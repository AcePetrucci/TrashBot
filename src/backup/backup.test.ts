import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, Ref } from "effect";
import { TestClock } from "effect/testing";
import { ALERT_CHANNEL, BACKUP_CHANNEL, TestDiscord, testLayer } from "../invocation/testing.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { catchUp, weekly } from "./backup.ts";

const MONDAY_6 = Date.parse("2026-12-28T06:00:00.000Z");
const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;

const posts = Effect.gen(function* () {
  const test = yield* TestDiscord;

  return yield* Ref.get(test.posts);
});

const lastBackupAt = (timestamp: string) =>
  Effect.gen(function* () {
    const test = yield* TestDiscord;
    yield* Ref.set(test.lastMessages, { [BACKUP_CHANNEL]: { content: "", timestamp } });
  });

describe("dump catch-up", () => {
  it.effect("dumps at once into an empty backup channel, as a file with no text", () =>
    Effect.gen(function* () {
      const quotes = yield* Quotes;
      yield* quotes.add({ serverId: "1", authorId: "2", text: "kept" });
      yield* TestClock.setTime(MONDAY_6);
      yield* catchUp;
      const [post] = yield* posts;

      assert.strictEqual(post?.channelId, BACKUP_CHANNEL);
      assert.strictEqual(post?.message.file?.name, "trashbot-2026-12-28T06-00-00Z.sql");
      assert.include(post?.message.file?.content, 'INSERT INTO "quotes"');
      assert.isUndefined(post?.message.content);
      assert.isUndefined(post?.message.embeds);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("skips when the last dump is after the last Monday 06:00", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 + 3 * DAY);
      yield* lastBackupAt(new Date(MONDAY_6 + 5 * SECOND).toISOString());
      yield* catchUp;

      assert.deepStrictEqual(yield* posts, []);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("dumps when the last dump is before the last Monday 06:00, however recent", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 + DAY);
      yield* lastBackupAt(new Date(MONDAY_6 - DAY).toISOString());
      yield* catchUp;

      assert.strictEqual((yield* posts).length, 1);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("dumps on a start seconds after a missed Monday 06:00", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 + 10 * SECOND);
      yield* lastBackupAt(new Date(MONDAY_6 - 7 * DAY + 20 * SECOND).toISOString());
      yield* catchUp;

      assert.strictEqual((yield* posts).length, 1);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("skips on a start just before Monday 06:00 after last week's dump", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 - 1);
      yield* lastBackupAt(new Date(MONDAY_6 - 7 * DAY + 5 * SECOND).toISOString());
      yield* catchUp;

      assert.deepStrictEqual(yield* posts, []);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("skips when the last dump is at exactly the last Monday 06:00", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 + DAY);
      yield* lastBackupAt(new Date(MONDAY_6).toISOString());
      yield* catchUp;

      assert.deepStrictEqual(yield* posts, []);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("counts a start at exactly Monday 06:00 as after that Monday's run", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6);
      yield* lastBackupAt(new Date(MONDAY_6 - 7 * DAY + 5 * SECOND).toISOString());
      yield* catchUp;

      assert.strictEqual((yield* posts).length, 1);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("alerts when the dump post fails, and returns", () =>
    Effect.gen(function* () {
      const test = yield* TestDiscord;
      yield* Ref.set(test.failingChannels, new Set([BACKUP_CHANNEL]));
      yield* catchUp;
      const [alert] = yield* posts;

      assert.strictEqual(alert?.channelId, ALERT_CHANNEL);
      assert.include(alert?.message.content, "`catch-up:DiscordError`");
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("never dumps on a copy", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6);
      yield* catchUp;

      assert.deepStrictEqual(yield* posts, []);
    }).pipe(Effect.provide(testLayer("copy"))),
  );
});

describe("weekly dump", () => {
  it.effect("posts every Monday at 06:00 UTC, and not before", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 - 2 * DAY);
      const fiber = yield* Effect.forkChild(weekly);

      yield* TestClock.adjust(2 * DAY - 60_000);
      assert.strictEqual((yield* posts).length, 0);

      yield* TestClock.adjust(60_000);
      assert.strictEqual((yield* posts).length, 1);
      assert.strictEqual(
        (yield* posts)[0]?.message.file?.name,
        "trashbot-2026-12-28T06-00-00Z.sql",
      );

      yield* TestClock.adjust(7 * DAY);
      assert.strictEqual((yield* posts).length, 2);

      yield* Fiber.interrupt(fiber);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("runs on after a failed week", () =>
    Effect.gen(function* () {
      const test = yield* TestDiscord;
      yield* Ref.set(test.failingChannels, new Set([BACKUP_CHANNEL]));
      yield* TestClock.setTime(MONDAY_6 - DAY);
      const fiber = yield* Effect.forkChild(weekly);

      yield* TestClock.adjust(DAY);
      assert.include((yield* posts)[0]?.message.content, "`dump:DiscordError`");

      yield* Ref.set(test.failingChannels, new Set());
      yield* TestClock.adjust(7 * DAY);
      assert.strictEqual((yield* posts)[1]?.channelId, BACKUP_CHANNEL);

      yield* Fiber.interrupt(fiber);
    }).pipe(Effect.provide(testLayer())),
  );

  it.effect("never runs on a copy", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(MONDAY_6 - DAY);
      const fiber = yield* Effect.forkChild(weekly);

      yield* TestClock.adjust(8 * DAY);
      assert.deepStrictEqual(yield* posts, []);

      yield* Fiber.interrupt(fiber);
    }).pipe(Effect.provide(testLayer("copy"))),
  );
});
