import { assert, describe, it } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { TestClock } from "effect/testing";
import { ALERT_CHANNEL, discordLayer, TestDiscord } from "../invocation/testing.ts";
import { Alert, alertText } from "./Alert.ts";

const input = {
  key: "refusal:schema",
  errorTag: "SchemaMismatch",
  errorMessage: "The database's latest migration is 2, the code's is 1\nsecond line",
};

const START = Date.parse("2026-12-28T06:00:00.000Z");

const seedLast = (content: string, timestamp: string) =>
  Effect.gen(function* () {
    const test = yield* TestDiscord;
    yield* Ref.set(test.lastMessages, { [ALERT_CHANNEL]: { content, timestamp } });
  });

const posts = Effect.gen(function* () {
  const test = yield* TestDiscord;

  return yield* Ref.get(test.posts);
});

describe("Alert", () => {
  it("holds the key, the ref, the Server, the Bot Command and the first line of the error", () => {
    assert.strictEqual(
      alertText({
        ...input,
        key: "invocation:SqlError",
        ref: "k3f9a",
        serverId: "1",
        command: "quote.random",
      }),
      "`invocation:SqlError` · ref k3f9a · server 1 · quote.random\nSchemaMismatch: The database's latest migration is 2, the code's is 1",
    );
  });

  it.effect("posts to the alert channel", () =>
    Effect.gen(function* () {
      const alert = yield* Alert;
      yield* alert.alert(input);
      const sent = yield* posts;

      assert.strictEqual(sent.length, 1);
      assert.strictEqual(sent[0]?.channelId, ALERT_CHANNEL);
    }).pipe(Effect.provide(discordLayer("production"))),
  );

  it.effect("skips the same key under 1 hour old, and posts at 1 hour", () =>
    Effect.gen(function* () {
      const alert = yield* Alert;
      yield* TestClock.setTime(START + 59 * 60_000);
      yield* seedLast(alertText(input), "2026-12-28T06:00:00.000+00:00");

      yield* alert.alert(input);
      assert.strictEqual((yield* posts).length, 0);

      yield* TestClock.setTime(START + 60 * 60_000);
      yield* alert.alert(input);
      assert.strictEqual((yield* posts).length, 1);
    }).pipe(Effect.provide(discordLayer("production"))),
  );

  it.effect("posts a different key at once", () =>
    Effect.gen(function* () {
      const alert = yield* Alert;
      yield* TestClock.setTime(START + 60_000);
      yield* seedLast(alertText({ ...input, key: "refusal:ready" }), "2026-12-28T06:00:00.000Z");

      yield* alert.alert(input);
      assert.strictEqual((yield* posts).length, 1);
    }).pipe(Effect.provide(discordLayer("production"))),
  );

  it.effect("on a copy only logs", () =>
    Effect.gen(function* () {
      const alert = yield* Alert;
      yield* alert.alert(input);

      assert.strictEqual((yield* posts).length, 0);
    }).pipe(Effect.provide(discordLayer("copy"))),
  );
});
