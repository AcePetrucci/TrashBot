import { NodeRuntime } from "@effect/platform-node";
import { DiscordREST } from "dfx";
import { Deferred, Effect, Layer, Logger, References } from "effect";
import { Alert } from "./alert/Alert.ts";
import { handle, isInvocation } from "./botCommands/handle.ts";
import { AppConfig } from "./config/AppConfig.ts";
import { BotUser } from "./invocation/Invocation.ts";
import {
  ApplicationId,
  gatewayLayer,
  listen,
  preflightApi,
  register,
  restLayer,
} from "./invocation/discord/live.ts";
import { describeError } from "./alert/describeError.ts";
import { runInvocation } from "./invocation/run.ts";
import { CustomCommands } from "./persistence/CustomCommands.ts";
import * as Database from "./persistence/Database.ts";
import { Quotes } from "./persistence/Quotes.ts";
import { checkSchema } from "./persistence/SchemaCheck.ts";
import { awaitReady, preflight } from "./startup/Refusal.ts";
import { refuse } from "./startup/refuse.ts";

const registerSlashCommands = (applicationId: string) =>
  register(applicationId).pipe(
    Effect.catch((error) =>
      Effect.gen(function* () {
        const alert = yield* Alert;
        const described = describeError(error);

        yield* Effect.logError("Slash registration failed").pipe(
          Effect.annotateLogs({ error: described.tag }),
        );
        yield* alert.alert({
          key: `registration:${described.tag}`,
          errorTag: described.tag,
          errorMessage: described.message,
        });
      }),
    ),
  );

const connected = (applicationId: string) =>
  Effect.gen(function* () {
    const ready = yield* Deferred.make<void>();
    const config = yield* AppConfig;

    return yield* Effect.gen(function* () {
      yield* listen(runInvocation(handle, isInvocation));
      yield* registerSlashCommands(applicationId).pipe(Effect.forkScoped);
      yield* awaitReady(ready).pipe(refuse("refusal:ready"));
      yield* Effect.logInfo("started");

      return yield* Effect.never;
    }).pipe(
      Effect.provide(gatewayLayer(config, ready)),
      Effect.provideService(ApplicationId, applicationId),
      Effect.scoped,
    );
  });

const start = Effect.gen(function* () {
  yield* checkSchema.pipe(refuse("refusal:schema"));

  const rest = yield* DiscordREST;
  const { bot, applicationId } = yield* preflight(preflightApi(rest)).pipe(
    refuse("refusal:preflight"),
  );

  return yield* connected(applicationId).pipe(Effect.provideService(BotUser, bot));
});

const program = Effect.gen(function* () {
  const config = yield* AppConfig.read;
  const services = Layer.mergeAll(Quotes.layer, CustomCommands.layer, Alert.layer).pipe(
    Layer.provideMerge(restLayer(config)),
    Layer.provideMerge(
      Database.layer({ url: config.databaseUrl, authToken: config.databaseAuthToken }),
    ),
    Layer.provideMerge(Layer.succeed(AppConfig, config)),
  );

  return yield* start.pipe(
    Effect.provide(services),
    Effect.provideService(References.MinimumLogLevel, config.logLevel),
  );
});

program.pipe(Effect.provide(Logger.layer([Logger.consoleLogFmt])), NodeRuntime.runMain);
