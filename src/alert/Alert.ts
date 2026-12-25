import { Clock, Context, Duration, Effect, Layer, Option } from "effect";
import { AppConfig } from "../config/AppConfig.ts";
import { DiscordApi, type LastMessage } from "../invocation/Invocation.ts";

export interface AlertInput {
  readonly key: string;
  readonly ref?: string | undefined;
  readonly serverId?: string | undefined;
  readonly command?: string | undefined;
  readonly errorTag: string;
  readonly errorMessage: string;
}

const DEDUPE_WINDOW = Duration.hours(1);
const KEY_LINE = /^`([^`]+)`/u;

export const alertText = (input: AlertInput) => {
  const details = [
    `\`${input.key}\``,
    input.ref === undefined ? null : `ref ${input.ref}`,
    input.serverId === undefined ? null : `server ${input.serverId}`,
    input.command,
  ].filter((part) => part !== null && part !== undefined);
  const firstLine = input.errorMessage.split("\n", 1)[0] ?? "";

  return `${details.join(" · ")}\n${input.errorTag}: ${firstLine}`;
};

const isRecentDuplicate = (last: LastMessage, key: string, now: number) => {
  if (KEY_LINE.exec(last.content)?.[1] !== key) {
    return false;
  }

  return now - Date.parse(last.timestamp) < Duration.toMillis(DEDUPE_WINDOW);
};

const make = Effect.gen(function* () {
  const config = yield* AppConfig;
  const api = yield* DiscordApi;

  const post = Effect.fnUntraced(function* (input: AlertInput) {
    const last = yield* api.lastMessage(config.alertChannelId);
    const now = yield* Clock.currentTimeMillis;

    if (Option.isSome(last) && isRecentDuplicate(last.value, input.key, now)) {
      yield* Effect.logInfo("alert deduped").pipe(Effect.annotateLogs({ alert: input.key }));
      return;
    }

    yield* api.post(config.alertChannelId, { content: alertText(input) });
  });

  const alert = Effect.fn("Alert.alert")(function* (input: AlertInput) {
    yield* Effect.logWarning("alert").pipe(
      Effect.annotateLogs({ alert: input.key, ref: input.ref ?? "", error: input.errorTag }),
    );

    if (config.databaseKind === "copy") {
      return;
    }

    yield* post(input).pipe(
      Effect.catch((error) =>
        Effect.logError("alert post failed").pipe(
          Effect.annotateLogs({ alert: input.key, error: error._tag }),
        ),
      ),
    );
  });

  return { alert };
});

export class Alert extends Context.Service<Alert, Effect.Success<typeof make>>()(
  "trashbot/alert/Alert",
) {
  static readonly layer = Layer.effect(this, make);
}
