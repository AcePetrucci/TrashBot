import { assert, describe, it } from "@effect/vitest";
import { BOT_COMMAND_NAMES } from "./BotCommand.ts";
import { parsePrefix, prefixNames, splitPrefix } from "./prefix.ts";

describe("parsePrefix", () => {
  it.each([
    ["!quote", { _tag: "QuoteRandom" }],
    ["!quote   ", { _tag: "QuoteRandom" }],
    ["!Quote", { _tag: "QuoteRandom" }],
    ["!QUOTE 12", { _tag: "QuoteByNumber", number: 12 }],
    ["!quote 12", { _tag: "QuoteByNumber", number: 12 }],
    ["!quote #12", { _tag: "QuoteByNumber", number: 12 }],
    ["!quote\n#7", { _tag: "QuoteByNumber", number: 7 }],
    ["!quote 0x1F", { _tag: "QuoteSearch", words: "0x1F" }],
    ["!quote 1e2", { _tag: "QuoteSearch", words: "1e2" }],
    ["!quote Infinity", { _tag: "QuoteSearch", words: "Infinity" }],
    ["!quote 12 34", { _tag: "QuoteSearch", words: "12 34" }],
    ["!quote # 12", { _tag: "QuoteSearch", words: "# 12" }],
    ["!quote trash talk", { _tag: "QuoteSearch", words: "trash talk" }],
    ["!quote\nhi", { _tag: "QuoteSearch", words: "hi" }],
    ["!quote .*", { _tag: "QuoteSearch", words: ".*" }],
    ["!quote -hello", { _tag: "QuoteSearch", words: "-hello" }],
    [
      "!addquote truly trash - <@200000000000000001>",
      { _tag: "QuoteAdd", words: "truly trash", authorId: "200000000000000001" },
    ],
    [
      "!AddQuote a - b - <@!200000000000000001>",
      { _tag: "QuoteAdd", words: "a - b", authorId: "200000000000000001" },
    ],
    [
      "!addquote  line one\nline two  - <@200000000000000001> ",
      { _tag: "QuoteAdd", words: "line one\nline two", authorId: "200000000000000001" },
    ],
    [
      "!addquote\nfirst\n- x - <@200000000000000001>",
      { _tag: "QuoteAdd", words: "first\n- x", authorId: "200000000000000001" },
    ],
    ["!addquote truly trash", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote truly trash - Ann", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote truly trash - <@1> <@2>", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote truly trash - <@1> said", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote truly trash -<@1>", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote - <@1>", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote    - <@1>", { _tag: "Usage", of: "QuoteAdd" }],
    ["!addquote", { _tag: "Usage", of: "QuoteAdd" }],
    ["!dquote 12", { _tag: "QuoteDelete", number: 12 }],
    ["!delquote #12", { _tag: "QuoteDelete", number: 12 }],
    ["!DQuote\n3", { _tag: "QuoteDelete", number: 3 }],
    ["!dquote", { _tag: "Usage", of: "QuoteDelete" }],
    ["!dquote twelve", { _tag: "Usage", of: "QuoteDelete" }],
    ["!dquote 12 13", { _tag: "Usage", of: "QuoteDelete" }],
    ["!dquote 1e2", { _tag: "Usage", of: "QuoteDelete" }],
    ["!quotes", { _tag: "CommandRun", name: "quotes", values: "", silentIfMissing: true }],
    ["!quoteX 1", { _tag: "CommandRun", name: "quotex", values: "1", silentIfMissing: true }],
    [
      "!constructor",
      { _tag: "CommandRun", name: "constructor", values: "", silentIfMissing: true },
    ],
    [
      "!Slap Big John, Ann",
      { _tag: "CommandRun", name: "slap", values: "Big John, Ann", silentIfMissing: true },
    ],
    ["!dance\nmore", { _tag: "CommandRun", name: "dance", values: "more", silentIfMissing: true }],
    [
      "!addcommand dance - https://example.com/dance.gif",
      { _tag: "CommandAdd", name: "dance", text: "https://example.com/dance.gif" },
    ],
    [
      "!AddCommand Dance  -  line one\nline two ",
      { _tag: "CommandAdd", name: "Dance", text: "line one\nline two" },
    ],
    ["!addcommand\ndance - a - b", { _tag: "CommandAdd", name: "dance", text: "a - b" }],
    ["!addcommand dance -\ntext", { _tag: "Usage", of: "CommandAdd" }],
    ["!addcommand dance foo - text", { _tag: "Usage", of: "CommandAdd" }],
    ["!addcommand dance - ", { _tag: "Usage", of: "CommandAdd" }],
    ["!addcommand dance", { _tag: "Usage", of: "CommandAdd" }],
    ["!addcommand", { _tag: "Usage", of: "CommandAdd" }],
    ["!addcommand dance-text", { _tag: "Usage", of: "CommandAdd" }],
    ["!dcommand dance", { _tag: "CommandDelete", name: "dance" }],
    ["!delcommand  Dance ", { _tag: "CommandDelete", name: "Dance" }],
    ["!dcommand", { _tag: "Usage", of: "CommandDelete" }],
    ["!dcommand a b", { _tag: "Usage", of: "CommandDelete" }],
    ["!trash", { _tag: "Help" }],
    ["!TRASH whatever", { _tag: "Help" }],
    ["!quote -h", { _tag: "Help" }],
    ["!addquote -h", { _tag: "Help" }],
    ["!dcommand\n-h", { _tag: "Help" }],
    ["!quote -H", { _tag: "QuoteSearch", words: "-H" }],
    ["!quote a -h", { _tag: "QuoteSearch", words: "a -h" }],
    ["!dance -h", { _tag: "CommandRun", name: "dance", values: "-h", silentIfMissing: true }],
    ["!quoteratio", { _tag: "QuoteRatio", memberId: null }],
    ["!quoteratio for me please", { _tag: "QuoteRatio", memberId: null }],
    ["!quoteratio <@200000000000000001>", { _tag: "QuoteRatio", memberId: "200000000000000001" }],
    [
      "!quoteratio of <@!200000000000000002> and <@200000000000000001>",
      { _tag: "QuoteRatio", memberId: "200000000000000002" },
    ],
  ])("%j parses", (content, expected) => {
    assert.deepStrictEqual(parsePrefix(content), expected);
  });

  it.each(["quote", "! quote", "!!quote", "!1quote", "!", "", "hello !quote", "!__proto__"])(
    "%j is not a Bot Command",
    (content) => {
      assert.isNull(parsePrefix(content));
    },
  );

  it("opens the gate for a letter of any script, and only for a letter", () => {
    assert.deepStrictEqual(splitPrefix("!ação já"), { name: "ação", rest: " já" });
    assert.deepStrictEqual(splitPrefix("!日本"), { name: "日本", rest: "" });
    assert.deepStrictEqual(splitPrefix("!Ça\nva"), { name: "ça", rest: "\nva" });
    assert.isNull(splitPrefix("!1abc"));
    assert.isNull(splitPrefix("!_abc"));
  });

  it("parses only names that a Custom Command may not take", () => {
    for (const name of prefixNames()) {
      assert.isTrue(BOT_COMMAND_NAMES.has(name), name);
    }
  });
});
