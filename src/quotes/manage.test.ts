import { assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Ref } from "effect";
import { handle } from "../commands/handle.ts";
import type { BotCommand } from "../invocation/BotCommand.ts";
import { runInvocation } from "../invocation/run.ts";
import {
  bot,
  input,
  MEMBER,
  replies,
  SERVER,
  server,
  TestDiscord,
  testLayer,
} from "../invocation/testing.ts";
import { Quotes } from "../persistence/Quotes.ts";

const ANN = "300000000000000010";
const LEFT = "300000000000000011";

const invoke = (command: BotCommand) =>
  Effect.gen(function* () {
    yield* runInvocation(handle)(yield* input(command));
    const sent = yield* replies;

    return sent[sent.length - 1]?.embeds?.[0];
  });

const seed = (count: number, authorId = ANN) =>
  Effect.gen(function* () {
    const quotes = yield* Quotes;

    for (let i = 0; i < count; i++) {
      yield* quotes.add({ serverId: SERVER, authorId, text: `quote ${i + 1}` });
    }
  });

const run = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const test = yield* TestDiscord;
    yield* Ref.set(test.members, {
      [ANN]: { displayName: "Ann", avatarUrl: "https://cdn.example/ann.png" },
      [MEMBER]: { displayName: "Bob", avatarUrl: "https://cdn.example/bob.png" },
    });

    return yield* effect;
  }).pipe(Effect.provide(Quotes.layer.pipe(Layer.provideMerge(testLayer()))));

describe("!addquote", () => {
  it.effect("answers with the new Quote embed and its number in the footer", () =>
    run(
      Effect.gen(function* () {
        yield* seed(2);
        const embed = yield* invoke({ _tag: "QuoteAdd", words: "truly trash", authorId: ANN });

        assert.deepStrictEqual(embed, {
          author: { name: "Ann", iconUrl: "https://cdn.example/ann.png" },
          title: "#3: truly trash",
          timestamp: "1970-01-01T00:00:00.000Z",
          footer: "Added Quote #3",
        });
      }),
    ),
  );

  it.effect("refuses more than 4000 characters and keeps nothing", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        const embed = yield* invoke({ _tag: "QuoteAdd", words: "x".repeat(4123), authorId: ANN });
        const over = yield* invoke({ _tag: "QuoteAdd", words: "x".repeat(4001), authorId: ANN });
        const fits = yield* invoke({ _tag: "QuoteAdd", words: "x".repeat(4000), authorId: ANN });

        assert.strictEqual(
          embed?.description,
          "A Quote can have at most 4000 characters. This one has 4123.",
        );
        assert.strictEqual(
          over?.description,
          "A Quote can have at most 4000 characters. This one has 4001.",
        );
        assert.strictEqual(fits?.footer, "Added Quote #1");
        assert.strictEqual(yield* quotes.liveCount(SERVER), 1);
      }),
    ),
  );

  it.effect("answers an empty Slash text with the usage text and keeps nothing", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        const embed = yield* invoke({ _tag: "QuoteAdd", words: "", authorId: ANN });

        assert.match(embed?.description ?? "", /^Use `!addquote/u);
        assert.strictEqual(yield* quotes.liveCount(SERVER), 0);
      }),
    ),
  );

  it.effect("answers bad syntax with the usage text", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* invoke({ _tag: "Usage", of: "QuoteAdd" });

        assert.strictEqual(
          embed?.description,
          "Use `!addquote <words> - @author`. Example: `!addquote This bot is truly trash - @Ann`",
        );
        assert.deepStrictEqual(embed?.author, { name: bot.name, iconUrl: bot.avatarUrl });
      }),
    ),
  );
});

describe("!dquote", () => {
  it.effect("answers with the Server's name and icon, for a soft delete and a removal", () =>
    run(
      Effect.gen(function* () {
        yield* seed(3);
        const soft = yield* invoke({ _tag: "QuoteDelete", number: 2 });
        const removed = yield* invoke({ _tag: "QuoteDelete", number: 3 });
        const author = { name: server.name, iconUrl: "https://cdn.example/server.png" };

        assert.deepStrictEqual(soft, { author, description: "Deleted Quote #2." });
        assert.deepStrictEqual(removed, { author, description: "Deleted Quote #3." });
      }),
    ),
  );

  it.effect("answers a Deleted Quote", () =>
    run(
      Effect.gen(function* () {
        yield* seed(3);
        yield* invoke({ _tag: "QuoteDelete", number: 1 });
        const embed = yield* invoke({ _tag: "QuoteDelete", number: 1 });

        assert.strictEqual(embed?.description, "Quote #1 is already deleted.");
      }),
    ),
  );

  it.effect("answers an unknown Quote Number", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* invoke({ _tag: "QuoteDelete", number: 12 });

        assert.strictEqual(embed?.description, "There is no Quote #12.");
      }),
    ),
  );

  it.effect("answers a bad argument with the usage text", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* invoke({ _tag: "Usage", of: "QuoteDelete" });

        assert.strictEqual(embed?.description, "Use `!dquote <number>`. Example: `!dquote 12`");
      }),
    ),
  );
});

describe("!quoteratio", () => {
  it.effect("shows a member's count and share of the live Quotes", () =>
    run(
      Effect.gen(function* () {
        yield* seed(2);
        yield* seed(1, MEMBER);
        const embed = yield* invoke({ _tag: "QuoteRatio", memberId: ANN });

        assert.deepStrictEqual(embed, {
          author: { name: "Ann", iconUrl: "https://cdn.example/ann.png" },
          fields: [
            { name: "Quotes", value: "Ann has 2 Quotes out of 3." },
            { name: "Share", value: "Ann has 66.67% of this Server's Quotes." },
          ],
        });
      }),
    ),
  );

  it.effect("defaults to the sender and says 1 Quote", () =>
    run(
      Effect.gen(function* () {
        yield* seed(2);
        yield* seed(1, MEMBER);
        const embed = yield* invoke({ _tag: "QuoteRatio", memberId: null });

        assert.strictEqual(embed?.fields?.[0]?.value, "Bob has 1 Quote out of 3.");
        assert.strictEqual(embed?.fields?.[1]?.value, "Bob has 33.33% of this Server's Quotes.");
      }),
    ),
  );

  it.effect("says 0 Quotes, and [REDACTED] for a member who left", () =>
    run(
      Effect.gen(function* () {
        yield* seed(1);
        const embed = yield* invoke({ _tag: "QuoteRatio", memberId: LEFT });

        assert.deepStrictEqual(embed?.author, { name: "[REDACTED]", iconUrl: bot.avatarUrl });
        assert.strictEqual(embed?.fields?.[0]?.value, "[REDACTED] has 0 Quotes out of 1.");
        assert.strictEqual(
          embed?.fields?.[1]?.value,
          "[REDACTED] has 0.00% of this Server's Quotes.",
        );
      }),
    ),
  );

  it.effect("says a Server with no live Quotes has none yet", () =>
    run(
      Effect.gen(function* () {
        yield* seed(2);
        yield* invoke({ _tag: "QuoteDelete", number: 1 });
        yield* invoke({ _tag: "QuoteDelete", number: 2 });
        const embed = yield* invoke({ _tag: "QuoteRatio", memberId: null });

        assert.strictEqual(
          embed?.description,
          "This Server has no Quotes yet. Add one with `!addquote <words> - @author`.",
        );
      }),
    ),
  );
});
