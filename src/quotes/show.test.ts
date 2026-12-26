import { assert, describe, it } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { handle, isInvocation } from "../botCommands/handle.ts";
import type { BotCommand } from "../invocation/BotCommand.ts";
import { runInvocation } from "../invocation/run.ts";
import { bot, input, replies, SERVER, TestDiscord, testLayer } from "../invocation/testing.ts";
import { Quotes } from "../persistence/Quotes.ts";

const ANN = "300000000000000010";
const LEFT = "300000000000000011";

const seed = (texts: ReadonlyArray<string>, authorId = ANN) =>
  Effect.gen(function* () {
    const quotes = yield* Quotes;

    for (const text of texts) {
      yield* quotes.add({ serverId: SERVER, authorId, text });
    }
  });

const withAnn = Effect.gen(function* () {
  const test = yield* TestDiscord;
  yield* Ref.set(test.members, {
    [ANN]: { displayName: "Ann", avatarUrl: "https://cdn.example/ann.png" },
  });
});

const invoke = (command: BotCommand) =>
  Effect.gen(function* () {
    yield* runInvocation(handle, isInvocation)(yield* input(command));
    const sent = yield* replies;

    return sent[sent.length - 1]?.embeds?.[0];
  });

const run = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    yield* withAnn;
    return yield* effect;
  }).pipe(Effect.provide(testLayer()));

describe("!quote", () => {
  it.effect("shows a Quote with its Author's name, avatar and saved time", () =>
    run(
      Effect.gen(function* () {
        yield* seed(["truly trash"]);
        const embed = yield* invoke({ _tag: "QuoteByNumber", number: 1 });

        assert.deepStrictEqual(embed, {
          author: { name: "Ann", iconUrl: "https://cdn.example/ann.png" },
          title: "#1: truly trash",
          timestamp: "1970-01-01T00:00:00.000Z",
        });
      }),
    ),
  );

  it.effect("puts a text of 256 characters or more in the description", () =>
    run(
      Effect.gen(function* () {
        yield* seed(["x".repeat(251), "y".repeat(252)]);
        const short = yield* invoke({ _tag: "QuoteByNumber", number: 1 });
        const long = yield* invoke({ _tag: "QuoteByNumber", number: 2 });

        assert.strictEqual(short?.title?.length, 255);
        assert.isUndefined(short?.description);
        assert.strictEqual(long?.description, `### #2: ${"y".repeat(252)}`);
        assert.isUndefined(long?.title);
      }),
    ),
  );

  it.effect.each(["<@1>", "<@!2>", "<@&3>", "<#4>"])(
    "puts a text with the mention %s in the description",
    (mention) =>
      run(
        Effect.gen(function* () {
          yield* seed([`thanks ${mention}`]);
          const embed = yield* invoke({ _tag: "QuoteByNumber", number: 1 });

          assert.strictEqual(embed?.description, `### #1: thanks ${mention}`);
          assert.isUndefined(embed?.title);
        }),
      ),
  );

  it.effect("shows a Deleted Quote and an Author who left as [REDACTED], independently", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seed(["kept", "gone"]);
        yield* seed(["left"], LEFT);
        yield* quotes.remove(SERVER, 2);

        const deleted = yield* invoke({ _tag: "QuoteByNumber", number: 2 });
        const left = yield* invoke({ _tag: "QuoteByNumber", number: 3 });

        assert.strictEqual(deleted?.title, "#2: [REDACTED]");
        assert.strictEqual(deleted?.author?.name, "Ann");
        assert.strictEqual(left?.title, "#3: left");
        assert.deepStrictEqual(left?.author, { name: "[REDACTED]", iconUrl: bot.avatarUrl });
      }),
    ),
  );

  it.effect("answers an unknown Quote Number", () =>
    run(
      Effect.gen(function* () {
        yield* seed(["a"]);
        const embed = yield* invoke({ _tag: "QuoteByNumber", number: 12 });

        assert.strictEqual(embed?.title, "There is no Quote #12.");
        assert.deepStrictEqual(embed?.author, { name: bot.name, iconUrl: bot.avatarUrl });
      }),
    ),
  );

  it.effect("answers a search without a match", () =>
    run(
      Effect.gen(function* () {
        yield* seed(["a"]);
        const embed = yield* invoke({ _tag: "QuoteSearch", words: "trash" });

        assert.strictEqual(embed?.title, 'No Quote contains "trash".');
      }),
    ),
  );

  it.effect("shows a random match of a search", () =>
    run(
      Effect.gen(function* () {
        yield* seed(["no", "Trash here"]);
        const embed = yield* invoke({ _tag: "QuoteSearch", words: "trash" });

        assert.strictEqual(embed?.title, "#2: Trash here");
      }),
    ),
  );

  it.effect.each([
    { _tag: "QuoteRandom" },
    { _tag: "QuoteSearch", words: "a" },
  ] satisfies ReadonlyArray<BotCommand>)(
    "says a Server whose Quotes are all deleted has no Quotes ($_tag)",
    (command) =>
      run(
        Effect.gen(function* () {
          const quotes = yield* Quotes;
          yield* seed(["a", "b"]);
          yield* quotes.remove(SERVER, 1);
          yield* quotes.remove(SERVER, 2);
          const embed = yield* invoke(command);

          assert.strictEqual(
            embed?.title,
            "This Server has no Quotes yet. Add one with `!addquote <words> - @author`.",
          );
        }),
      ),
  );

  it.effect("shows a random live Quote", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seed(["deleted", "only live", "removed"]);
        yield* quotes.remove(SERVER, 1);
        yield* quotes.remove(SERVER, 3);

        for (let i = 0; i < 10; i++) {
          const embed = yield* invoke({ _tag: "QuoteRandom" });
          assert.strictEqual(embed?.title, "#2: only live");
        }
      }),
    ),
  );
});
