import { Clock, DateTime, Duration, Effect, Option, Schedule } from "effect";
import { alertOnFailure } from "../alert/alertOnFailure.ts";
import { AppConfig } from "../config/AppConfig.ts";
import { dump, fileName } from "../dump/Dump.ts";
import { DiscordApi, type LastMessage } from "../invocation/Invocation.ts";

export const WEEKLY = Schedule.cron("0 6 * * 1", "UTC");

export const CATCH_UP_AGE = Duration.days(7);

export const postDump = Effect.fn("postDump")(function* () {
  const config = yield* AppConfig;
  const api = yield* DiscordApi;
  const text = yield* dump;
  const name = fileName(yield* DateTime.now);

  yield* api.post(config.backupChannelId, { file: { name, content: text } });
  yield* Effect.logInfo("dump posted").pipe(Effect.annotateLogs({ file: name }));
});

const needsDump = (last: Option.Option<LastMessage>, now: number) => {
  if (Option.isNone(last)) {
    return true;
  }

  return now - Date.parse(last.value.timestamp) > Duration.toMillis(CATCH_UP_AGE);
};

export const catchUp = Effect.gen(function* () {
  const config = yield* AppConfig;
  const api = yield* DiscordApi;

  if (config.databaseKind === "copy") {
    return;
  }

  const last = yield* api.lastMessage(config.backupChannelId);
  const now = yield* Clock.currentTimeMillis;

  if (!needsDump(last, now)) {
    return;
  }

  yield* postDump();
}).pipe(alertOnFailure("catch-up"));

export const weekly = Effect.gen(function* () {
  const config = yield* AppConfig;

  if (config.databaseKind === "copy") {
    return;
  }

  yield* Effect.schedule(postDump().pipe(alertOnFailure("dump")), WEEKLY);
});
