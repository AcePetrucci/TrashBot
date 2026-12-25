import { assert, describe, it } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { DiscordError } from "../invocation/Invocation.ts";
import { ALERT_CHANNEL, discordLayer, TestDiscord } from "../invocation/testing.ts";
import { Unauthorized } from "./Refusal.ts";
import { refuse } from "./refuse.ts";

const posts = Effect.gen(function* () {
  const test = yield* TestDiscord;

  return yield* Ref.get(test.posts);
});

describe("refuse", () => {
  it.effect("refuses a bad token without an alert", () =>
    Effect.gen(function* () {
      const refused = yield* Effect.fail(new Unauthorized()).pipe(
        refuse("refusal:preflight"),
        Effect.flip,
      );

      assert.strictEqual(refused.key, "refusal:token");
      assert.deepStrictEqual(yield* posts, []);
    }).pipe(Effect.provide(discordLayer("production"))),
  );

  it.effect("refuses any other failure with an alert under the step's key", () =>
    Effect.gen(function* () {
      const refused = yield* Effect.fail(
        new DiscordError({ operation: "getMyApplication", status: 500, code: null }),
      ).pipe(refuse("refusal:preflight"), Effect.flip);
      const sent = yield* posts;

      assert.strictEqual(refused.key, "refusal:preflight");
      assert.strictEqual(sent[0]?.channelId, ALERT_CHANNEL);
      assert.include(sent[0]?.message.content, "`refusal:preflight`");
    }).pipe(Effect.provide(discordLayer("production"))),
  );
});
