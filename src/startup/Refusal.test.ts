import { assert, describe, it } from "@effect/vitest";
import { Deferred, Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { DiscordError } from "../invocation/Invocation.ts";
import { awaitReady, MESSAGE_CONTENT_FLAGS, preflight, Unauthorized } from "./Refusal.ts";

const bot = { name: "TrashBot", avatarUrl: "https://cdn.example/bot.png" };

const api = (flags: number) => ({
  currentUser: Effect.succeed(bot),
  application: Effect.succeed({ id: "500000000000000001", flags }),
});

describe("preflight", () => {
  it.effect.each([1 << 18, 1 << 19, MESSAGE_CONTENT_FLAGS | 1])("passes with flags %i", (flags) =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* preflight(api(flags)), {
        bot,
        applicationId: "500000000000000001",
      });
    }),
  );

  it.effect("refuses without a Message Content flag, with an alert", () =>
    Effect.gen(function* () {
      const refused = yield* preflight(api(1 << 23)).pipe(Effect.flip);

      assert.isTrue(refused._tag === "Refusal" && refused.key === "refusal:message-content");
    }),
  );

  it.effect("passes a bad token on as Unauthorized", () =>
    Effect.gen(function* () {
      const refused = yield* preflight({
        currentUser: Effect.fail(new Unauthorized()),
        application: Effect.succeed({ id: "500000000000000001", flags: MESSAGE_CONTENT_FLAGS }),
      }).pipe(Effect.flip);

      assert.strictEqual(refused._tag, "Unauthorized");
    }),
  );

  it.effect("passes any other failure on unchanged", () =>
    Effect.gen(function* () {
      const failed = yield* preflight({
        currentUser: Effect.fail(
          new DiscordError({ operation: "getMyUser", status: 500, code: null }),
        ),
        application: Effect.succeed({ id: "500000000000000001", flags: MESSAGE_CONTENT_FLAGS }),
      }).pipe(Effect.flip);

      assert.strictEqual(failed._tag, "DiscordError");
    }),
  );
});

describe("awaitReady", () => {
  it.effect("refuses when READY does not come within 2 minutes", () =>
    Effect.gen(function* () {
      const ready = yield* Deferred.make<void>();
      const fiber = yield* Effect.forkChild(awaitReady(ready).pipe(Effect.flip));

      yield* TestClock.adjust("119 seconds");
      assert.isUndefined(fiber.pollUnsafe());

      yield* TestClock.adjust("1 second");
      const refused = yield* Fiber.join(fiber);
      assert.strictEqual(refused.key, "refusal:ready");
    }),
  );

  it.effect("passes when READY comes in time", () =>
    Effect.gen(function* () {
      const ready = yield* Deferred.make<void>();
      const fiber = yield* Effect.forkChild(awaitReady(ready));

      yield* TestClock.adjust("90 seconds");
      yield* Deferred.succeed(ready, undefined);
      yield* Fiber.join(fiber);
    }),
  );
});
