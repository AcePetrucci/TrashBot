import { assert, describe, it } from "@effect/vitest";
import { Effect, Ref } from "effect";
import { SqlClient } from "effect/sql";
import { TestClock } from "effect/testing";
import { handle, isInvocation } from "../botCommands/handle.ts";
import type { BotCommand } from "../invocation/BotCommand.ts";
import type { InvocationKind } from "../invocation/Invocation.ts";
import { runInvocation } from "../invocation/run.ts";
import { input, replies, SERVER, TestDiscord, testLayer } from "../invocation/testing.ts";
import { CustomCommands } from "../persistence/CustomCommands.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { fromCustomId } from "../invocation/buttons.ts";

const ANN = "300000000000000010";
const LEFT = "300000000000000011";
const ICON = "https://cdn.example/server.png";

const invoke = (command: BotCommand, kind: InvocationKind = "prefix") =>
  Effect.gen(function* () {
    yield* runInvocation(handle, isInvocation)(yield* input(command, { kind }));
    const sent = yield* replies;

    return sent[sent.length - 1];
  });

const seedQuotes = (texts: ReadonlyArray<string>, authorId = ANN) =>
  Effect.gen(function* () {
    const quotes = yield* Quotes;

    for (const text of texts) {
      yield* quotes.add({ serverId: SERVER, authorId, text });
    }
  });

const numbered = (count: number) => Array.from({ length: count }, (_, i) => `quote ${i + 1}`);

const run = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const test = yield* TestDiscord;
    yield* Ref.set(test.members, {
      [ANN]: { displayName: "Ann", avatarUrl: "https://cdn.example/ann.png" },
    });

    return yield* effect;
  }).pipe(Effect.provide(testLayer()));

describe("!quotelist", () => {
  it.effect("shows the first page of 10 with its footer and buttons", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes(numbered(11));
        const message = yield* invoke({ _tag: "List", list: "quotes", page: 0 });
        const embed = message?.embeds?.[0];

        assert.deepStrictEqual(embed?.author, { name: "Test Server", iconUrl: ICON });
        assert.strictEqual(embed?.title, "Quotes");
        assert.strictEqual(embed?.footer, "Page 1 of 2 · 11 Quotes");
        assert.isUndefined(embed?.description);
        assert.strictEqual(embed?.fields?.length, 10);
        assert.deepStrictEqual(embed?.fields?.[0], {
          name: "#1 · Ann",
          value: "quote 1\n-# <t:0:d>",
        });
        assert.deepStrictEqual(message?.buttons, [
          { customId: "list:quotes:prev:0", label: "◀", disabled: true },
          { customId: "list:quotes:next:1", label: "▶", disabled: false },
          { customId: "list:quotes:export:0", label: "Export .txt", disabled: false },
        ]);
      }),
    ),
  );

  it.effect("shows the last page with ▶ disabled, and a page past the end as the last", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes(numbered(11));
        const last = yield* invoke({ _tag: "List", list: "quotes", page: 1 }, "button");
        const past = yield* invoke({ _tag: "List", list: "quotes", page: 7 }, "button");

        assert.deepStrictEqual(last?.embeds?.[0]?.fields, [
          { name: "#11 · Ann", value: "quote 11\n-# <t:0:d>" },
        ]);
        assert.strictEqual(last?.embeds?.[0]?.footer, "Page 2 of 2 · 11 Quotes");
        assert.deepStrictEqual(
          last?.buttons?.map((button) => [button.customId, button.disabled]),
          [
            ["list:quotes:prev:0", false],
            ["list:quotes:next:1", true],
            ["list:quotes:export:0", false],
          ],
        );
        assert.deepStrictEqual(past, last);
      }),
    ),
  );

  it.effect("disables both arrows on a single page and counts 1 Quote", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes(["only"]);
        const message = yield* invoke({ _tag: "List", list: "quotes", page: 0 });

        assert.strictEqual(message?.embeds?.[0]?.footer, "Page 1 of 1 · 1 Quote");
        assert.deepStrictEqual(
          message?.buttons?.slice(0, 2).map((button) => button.disabled),
          [true, true],
        );
      }),
    ),
  );

  it.effect("shows Deleted Quotes and Authors who left as [REDACTED]", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seedQuotes(["kept", "gone", "last"]);
        yield* seedQuotes(["left"], LEFT);
        yield* quotes.remove(SERVER, 2);
        const fields = (yield* invoke({ _tag: "List", list: "quotes", page: 0 }))?.embeds?.[0]
          ?.fields;

        assert.deepStrictEqual(fields, [
          { name: "#1 · Ann", value: "kept\n-# <t:0:d>" },
          { name: "#2 · Ann", value: "[REDACTED]\n-# <t:0:d>" },
          { name: "#3 · Ann", value: "last\n-# <t:0:d>" },
          { name: "#4 · [REDACTED]", value: "left\n-# <t:0:d>" },
        ]);
        assert.strictEqual(
          (yield* invoke({ _tag: "List", list: "quotes", page: 0 }))?.embeds?.[0]?.footer,
          "Page 1 of 1 · 3 Quotes",
        );
      }),
    ),
  );

  it.effect("counts pages over every row and the footer over live Quotes", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seedQuotes(numbered(11));
        yield* quotes.remove(SERVER, 1);
        const message = yield* invoke({ _tag: "List", list: "quotes", page: 0 });

        assert.strictEqual(message?.embeds?.[0]?.footer, "Page 1 of 2 · 10 Quotes");
      }),
    ),
  );

  it.effect("fetches each member of a page once", () =>
    run(
      Effect.gen(function* () {
        const test = yield* TestDiscord;
        yield* seedQuotes(numbered(5));
        yield* seedQuotes(["other"], LEFT);
        yield* invoke({ _tag: "List", list: "quotes", page: 0 });

        assert.strictEqual(yield* Ref.get(test.memberCalls), 2);
      }),
    ),
  );

  it.effect("keeps a text of exactly 250 characters whole", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes(["c".repeat(250)]);
        const field = (yield* invoke({ _tag: "List", list: "quotes", page: 0 }))?.embeds?.[0]
          ?.fields?.[0];

        assert.strictEqual(field?.value, `${"c".repeat(250)}\n-# <t:0:d>`);
      }),
    ),
  );

  it.effect("never splits an emoji at the cut", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes([`${"d".repeat(248)}😀${"e".repeat(10)}`]);
        const field = (yield* invoke({ _tag: "List", list: "quotes", page: 0 }))?.embeds?.[0]
          ?.fields?.[0];

        assert.isTrue(field?.value.startsWith(`${"d".repeat(248)}…\n`));
      }),
    ),
  );

  it.effect("cuts an entry's text at 250 characters and keeps the Author and date", () =>
    run(
      Effect.gen(function* () {
        yield* seedQuotes([`${"a".repeat(240)}\nline two ${"b".repeat(20)}`]);
        const field = (yield* invoke({ _tag: "List", list: "quotes", page: 0 }))?.embeds?.[0]
          ?.fields?.[0];
        const text = field?.value.slice(0, field.value.indexOf("\n-# "));

        assert.strictEqual(field?.name, "#1 · Ann");
        assert.strictEqual(text?.length, 250);
        assert.isTrue(text?.endsWith("…"));
        assert.isTrue(text?.includes(`${"a".repeat(240)} line two`));
        assert.isTrue(field?.value.endsWith("\n-# <t:0:d>"));
      }),
    ),
  );

  it.effect.each([
    ["quotes", "This Server has no Quotes yet. Add one with `!addquote <words> - @author`."],
    [
      "commands",
      "This Server has no Custom Commands yet. Add one with `!addcommand <name> - <text>`.",
    ],
  ] as const)("answers an empty %s list with the add hint and no buttons", ([list, text]) =>
    run(
      Effect.gen(function* () {
        const message = yield* invoke({ _tag: "List", list, page: 0 });

        assert.strictEqual(message?.embeds?.[0]?.description, text);
        assert.isUndefined(message?.buttons);
      }),
    ),
  );

  it.effect("answers a Server whose Quotes are all deleted as empty", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seedQuotes(["a", "b"]);
        yield* quotes.remove(SERVER, 1);
        yield* quotes.remove(SERVER, 2);
        const message = yield* invoke({ _tag: "List", list: "quotes", page: 0 });

        assert.match(message?.embeds?.[0]?.description ?? "", /^This Server has no Quotes yet/u);
        assert.isUndefined(message?.buttons);
      }),
    ),
  );
});

describe("!commandlist", () => {
  it.effect("lists Custom Commands by creation time with their Creator", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* TestClock.setTime(Date.parse("2026-01-02T00:00:00Z"));
        yield* commands.add({ serverId: SERVER, name: "zeta", creatorId: ANN, text: "first" });
        yield* TestClock.setTime(Date.parse("2026-01-03T00:00:00Z"));
        yield* commands.add({ serverId: SERVER, name: "alpha", creatorId: LEFT, text: "a\nb" });
        const embed = (yield* invoke({ _tag: "List", list: "commands", page: 0 }))?.embeds?.[0];

        assert.strictEqual(embed?.title, "Custom Commands");
        assert.deepStrictEqual(embed?.fields, [
          { name: "!zeta · Ann", value: "first\n-# <t:1767312000:d>" },
          { name: "!alpha · [REDACTED]", value: "a b\n-# <t:1767398400:d>" },
        ]);
        assert.strictEqual(embed?.footer, "Page 1 of 1 · 2 Custom Commands");
      }),
    ),
  );
});

describe("Export", () => {
  it.effect("sends the whole list as a .txt file with the header and uncut entries", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* seedQuotes([`${"x".repeat(300)}\nsecond line`, "gone", ...numbered(10)]);
        yield* quotes.remove(SERVER, 2);
        yield* TestClock.setTime(Date.parse("2026-12-25T12:00:00Z"));
        const file = (yield* invoke({ _tag: "ListExport", list: "quotes" }, "button"))?.file;
        const paragraphs = file?.content.split("\n\n");

        assert.strictEqual(file?.name, "quotes.txt");
        assert.strictEqual(paragraphs?.[0], "Test Server — Quotes — exported 2026-12-25");
        assert.strictEqual(
          paragraphs?.[1],
          `#1: ${"x".repeat(300)}\nsecond line — Ann · 1970-01-01`,
        );
        assert.strictEqual(paragraphs?.[2], "#2: [REDACTED] — Ann · 1970-01-01");
        assert.strictEqual(paragraphs?.length, 13);
      }),
    ),
  );

  it.effect("names the Custom Command file", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* commands.add({ serverId: SERVER, name: "dance", creatorId: ANN, text: "x" });
        const file = (yield* invoke({ _tag: "ListExport", list: "commands" }, "button"))?.file;

        assert.strictEqual(file?.name, "custom-commands.txt");
        assert.isTrue(file?.content.startsWith("Test Server — Custom Commands — exported "));
        assert.isTrue(file?.content.includes("\n\n!dance: x — Ann · 1970-01-01"));
      }),
    ),
  );
});

describe("button clicks", () => {
  it.effect("get the maintenance reply on a copy from anyone but the owner", () =>
    Effect.gen(function* () {
      const test = yield* TestDiscord;
      yield* seedQuotes(["a"]);
      yield* invoke({ _tag: "List", list: "quotes", page: 0 }, "button");

      assert.deepStrictEqual(yield* Ref.get(test.events), ["maintenance"]);
    }).pipe(Effect.provide(testLayer("copy"))),
  );

  it.effect("answer an Export of an empty list with an ephemeral reply", () =>
    run(
      Effect.gen(function* () {
        const message = yield* invoke({ _tag: "ListExport", list: "quotes" }, "button");

        assert.isTrue(message?.ephemeral);
        assert.match(message?.embeds?.[0]?.description ?? "", /^This Server has no Quotes yet/u);
      }),
    ),
  );

  it.effect("answer an unexpected error with a new message, not an update", () =>
    run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const test = yield* TestDiscord;
        yield* sql`DROP TABLE quotes`;
        yield* invoke({ _tag: "List", list: "quotes", page: 1 }, "button");

        assert.deepStrictEqual(yield* Ref.get(test.events), ["begin", "unexpected"]);
      }),
    ),
  );

  it.each([
    ["list:quotes:next:3", { _tag: "List", list: "quotes", page: 3 }],
    ["list:commands:prev:0", { _tag: "List", list: "commands", page: 0 }],
    ["list:quotes:export:0", { _tag: "ListExport", list: "quotes" }],
    ["list:quotes:jump:1", null],
    ["list:other:next:1", null],
    ["list:quotes:next:-1", null],
    ["something", null],
  ])("reads the custom_id %s", (customId, expected) => {
    assert.deepStrictEqual(fromCustomId(customId), expected);
  });
});
