import { Clock, Cron, DateTime, Effect, Option, Schedule } from "effect";
import { alertOnFailure } from "../alert/alertOnFailure.ts";
import { AppConfig } from "../config/AppConfig.ts";
import { dump, fileName } from "../dump/Dump.ts";
import { DiscordApi, type LastMessage } from "../invocation/Invocation.ts";

const WEEKLY_CRON = Cron.parseUnsafe("0 6 * * 1", "UTC");

export const WEEKLY = Schedule.cron(WEEKLY_CRON);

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

  const lastWeeklyRun = Cron.prev(WEEKLY_CRON, now + 1).getTime();

  return Date.parse(last.value.timestamp) < lastWeeklyRun;
};

export const catchUp = Effect.gen(function* () {
  const config = yield* AppConfig;
  const api = yield* DiscordApi;

  if (config.databaseKind === "copy") {
    return;
  }

  const now = yield* Clock.currentTimeMillis;
  const last = yield* api.lastMessage(config.backupChannelId);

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
