import { assert, describe, it } from "@effect/vitest";
import { Effect, Logger, Ref } from "effect";
import { SqlClient } from "effect/sql";
import { handle, isInvocation } from "../botCommands/handle.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { runInvocation } from "./run.ts";
import {
  ALERT_CHANNEL,
  input,
  MEMBER,
  OWNER,
  replies,
  SERVER,
  TestDiscord,
  testLayer,
} from "./testing.ts";

const SENTINEL = "SENTINEL-c0ffee-words";

const capture = (lines: Array<string>) =>
  Logger.layer([
    Logger.make((options) => {
      lines.push(Logger.formatLogFmt.log(options));
    }),
  ]);

const run = <A, E, R>(effect: Effect.Effect<A, E, R>, kind: "production" | "copy" = "production") =>
  effect.pipe(Effect.provide(testLayer(kind)));

describe("runInvocation", () => {
  it.effect("on a copy answers only the owner; everyone else gets the maintenance reply", () =>
    run(
      Effect.gen(function* () {
        const test = yield* TestDiscord;
        const quotes = yield* Quotes;
        yield* quotes.add({ serverId: SERVER, authorId: OWNER, text: "hello" });

        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteRandom" }, { senderId: MEMBER }));
        const maintenance = yield* Ref.get(test.maintenance);
        assert.strictEqual(maintenance[0]?.embeds?.[0]?.description, "TrashBot is in maintenance.");
        assert.deepStrictEqual(yield* replies, []);

        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteRandom" }, { senderId: OWNER }));
        assert.strictEqual((yield* replies)[0]?.embeds?.[0]?.title, "#1: hello");
        assert.strictEqual((yield* Ref.get(test.maintenance)).length, 1);
      }),
      "copy",
    ),
  );

  it.effect(
    "on a copy sends a Slash maintenance reply before any defer, and none to the owner",
    () =>
      run(
        Effect.gen(function* () {
          const test = yield* TestDiscord;
          const quotes = yield* Quotes;
          yield* quotes.add({ serverId: SERVER, authorId: OWNER, text: "hello" });

          yield* runInvocation(
            handle,
            isInvocation,
          )(yield* input({ _tag: "QuoteRandom" }, { senderId: MEMBER, kind: "slash" }));
          assert.deepStrictEqual(yield* Ref.get(test.events), ["maintenance"]);

          yield* runInvocation(
            handle,
            isInvocation,
          )(yield* input({ _tag: "QuoteRandom" }, { senderId: OWNER, kind: "slash" }));
          assert.deepStrictEqual(yield* Ref.get(test.events), ["maintenance", "begin", "reply"]);
        }),
        "copy",
      ),
  );

  it.effect("on production answers everyone", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* quotes.add({ serverId: SERVER, authorId: OWNER, text: "hello" });

        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteRandom" }, { senderId: MEMBER }));
        assert.strictEqual((yield* replies)[0]?.embeds?.[0]?.title, "#1: hello");
      }),
    ),
  );

  it.effect("answers an unexpected error with a ref, alerts with it, and logs no user text", () => {
    const lines: Array<string> = [];

    return run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const test = yield* TestDiscord;
        yield* sql`DROP TABLE quotes`;

        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteSearch", words: SENTINEL }, { kind: "slash" }));

        const reply = (yield* replies)[0]?.embeds?.[0]?.description ?? "";
        const ref = /\(ref ([a-z0-9]{5})\)$/u.exec(reply)?.[1];
        const posts = yield* Ref.get(test.posts);
        const alert = posts[0]?.message.content ?? "";

        assert.match(reply, /^Something went wrong\. Try again later\. \(ref [a-z0-9]{5}\)$/u);
        assert.isDefined(ref);
        assert.strictEqual(posts.length, 1);
        assert.strictEqual(posts[0]?.channelId, ALERT_CHANNEL);
        assert.include(alert, "`invocation:SqlError`");
        assert.include(alert, `ref ${ref}`);
        assert.include(alert, `server ${SERVER}`);
        assert.include(alert, "quote.search");

        const invocationLine = lines.find((line) => line.includes("message=invocation"));
        assert.include(invocationLine, 'outcome="unexpected error"');
        assert.include(invocationLine, `ref=${ref}`);
        assert.include(invocationLine, "kind=slash");
        assert.isAbove(lines.length, 1);

        for (const text of [...lines, alert]) {
          assert.notInclude(text, SENTINEL);
        }
      }).pipe(Effect.provide(capture(lines))),
    );
  });

  it.effect("keeps the words of a failing write out of every log line and the alert", () => {
    const lines: Array<string> = [];

    return run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const test = yield* TestDiscord;
        yield* sql`DROP TABLE quotes`;

        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteAdd", words: SENTINEL, authorId: OWNER }));

        const alert = (yield* Ref.get(test.posts))[0]?.message.content ?? "";
        assert.include(alert, "`invocation:SqlError`");
        assert.isTrue(lines.some((line) => line.includes("level=ERROR")));

        for (const text of [...lines, alert]) {
          assert.notInclude(text, SENTINEL);
        }
      }).pipe(Effect.provide(capture(lines))),
    );
  });

  it.effect("the sentinel check itself sees text that does reach a log line", () => {
    const lines: Array<string> = [];

    return Effect.logInfo(`leak ${SENTINEL}`).pipe(
      Effect.provide(capture(lines)),
      Effect.andThen(
        Effect.sync(() => assert.isTrue(lines.some((line) => line.includes(SENTINEL)))),
      ),
    );
  });

  it.effect("logs one Info line per Invocation with its outcome", () => {
    const lines: Array<string> = [];

    return run(
      Effect.gen(function* () {
        yield* runInvocation(
          handle,
          isInvocation,
        )(yield* input({ _tag: "QuoteByNumber", number: 3 }));
        const line = lines.find((entry) => entry.includes("message=invocation")) ?? "";

        assert.include(line, "level=INFO");
        assert.include(line, "kind=prefix");
        assert.include(line, `server=${SERVER}`);
        assert.include(line, `sender=${MEMBER}`);
        assert.include(line, "command=quote.number");
        assert.include(line, 'outcome="expected error"');
        assert.match(line, /duration_ms=\d+/u);
        assert.match(line, /ref=[a-z0-9]{5}/u);
      }).pipe(Effect.provide(capture(lines))),
    );
  });
});
