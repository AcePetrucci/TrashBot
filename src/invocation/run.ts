import { Cause, Clock, Effect, type Option, Random } from "effect";
import { Alert } from "../alert/Alert.ts";
import { describeError } from "../alert/describeError.ts";
import { AppConfig } from "../config/AppConfig.ts";
import { type BotCommand, botCommandName } from "./BotCommand.ts";
import {
  BotUser,
  type DiscordError,
  DiscordApi,
  ExpectedError,
  Invocation,
  type InvocationKind,
  type Member,
  Servers,
  type Transport,
} from "./Invocation.ts";
import { maintenanceReply, unexpectedReply } from "./replies.ts";

export interface InvocationInput {
  readonly kind: InvocationKind;
  readonly serverId: string;
  readonly senderId: string;
  readonly command: BotCommand;
  readonly transport: Transport;
}

const answerExpected =
  (transport: Transport) =>
  <E>(error: E): Effect.Effect<"expected error", E | DiscordError> => {
    if (error instanceof ExpectedError) {
      return transport.reply(error.reply).pipe(Effect.as("expected error" as const));
    }

    return Effect.fail(error);
  };

const REF_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export const makeRef = Effect.gen(function* () {
  let ref = "";

  for (let i = 0; i < 5; i++) {
    ref += REF_ALPHABET[yield* Random.nextIntBetween(0, REF_ALPHABET.length, { halfOpen: true })];
  }

  return ref;
});

const memoizedMember = (api: DiscordApi["Service"], serverId: string) => {
  const memo = new Map<string, Effect.Effect<Option.Option<Member>, DiscordError>>();

  return (userId: string) =>
    Effect.gen(function* () {
      const hit = memo.get(userId);

      if (hit !== undefined) {
        return yield* hit;
      }

      const fetch = yield* Effect.cached(api.member(serverId, userId));
      memo.set(userId, fetch);

      return yield* fetch;
    });
};

export const runInvocation =
  <E, R, E2, R2>(
    handle: (command: BotCommand) => Effect.Effect<void, E, R | Invocation>,
    isInvocation: (command: BotCommand, serverId: string) => Effect.Effect<boolean, E2, R2>,
  ) =>
  (input: InvocationInput) =>
    Effect.gen(function* () {
      const counts = yield* isInvocation(input.command, input.serverId);

      if (!counts) {
        return;
      }

      const config = yield* AppConfig;
      const alert = yield* Alert;
      const api = yield* DiscordApi;
      const servers = yield* Servers;
      const bot = yield* BotUser;
      const started = yield* Clock.currentTimeMillis;
      const ref = yield* makeRef;
      const command = botCommandName(input.command);
      const logEnd = (outcome: string) =>
        Effect.gen(function* () {
          const ended = yield* Clock.currentTimeMillis;

          yield* Effect.logInfo("invocation").pipe(
            Effect.annotateLogs({
              kind: input.kind,
              server: input.serverId,
              sender: input.senderId,
              command,
              outcome,
              duration_ms: ended - started,
              ref,
            }),
          );
        });

      if (config.databaseKind === "copy" && input.senderId !== config.ownerId) {
        yield* input.transport.maintenance(maintenanceReply(bot)).pipe(Effect.ignore);
        yield* logEnd("expected error");
        return;
      }

      const invocation = Invocation.of({
        serverId: input.serverId,
        senderId: input.senderId,
        bot,
        reply: input.transport.reply,
        member: memoizedMember(api, input.serverId),
        server: servers.get(input.serverId),
      });

      const exit = yield* input.transport.begin.pipe(
        Effect.andThen(handle(input.command)),
        Effect.catch(answerExpected(input.transport)),
        Effect.provideService(Invocation, invocation),
        Effect.exit,
      );

      if (exit._tag === "Success") {
        yield* logEnd(exit.value === "expected error" ? "expected error" : "ok");
        return;
      }

      const described = describeError(Cause.squash(exit.cause));

      yield* Effect.logError("invocation failed", exit.cause).pipe(Effect.annotateLogs({ ref }));
      yield* input.transport.unexpected(unexpectedReply(bot, ref)).pipe(Effect.ignore);
      yield* alert.alert({
        key: `invocation:${described.tag}`,
        ref,
        serverId: input.serverId,
        command,
        errorTag: described.tag,
        errorMessage: described.message,
      });
      yield* logEnd("unexpected error");
    });
