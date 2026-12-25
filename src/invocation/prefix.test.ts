import { assert, describe, it } from "@effect/vitest";
import { parsePrefix, splitPrefix } from "./prefix.ts";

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

  it.each([
    "quote",
    "! quote",
    "!!quote",
    "!1quote",
    "!",
    "",
    "!quotes",
    "!quoteX 1",
    "hello !quote",
    "!constructor",
    "!__proto__",
    "!toString",
  ])("%j is not a Bot Command", (content) => {
    assert.isNull(parsePrefix(content));
  });

  it("opens the gate for a letter of any script, and only for a letter", () => {
    assert.deepStrictEqual(splitPrefix("!ação já"), { name: "ação", rest: " já" });
    assert.deepStrictEqual(splitPrefix("!日本"), { name: "日本", rest: "" });
    assert.deepStrictEqual(splitPrefix("!Ça\nva"), { name: "ça", rest: "\nva" });
    assert.isNull(splitPrefix("!1abc"));
    assert.isNull(splitPrefix("!_abc"));
  });
});
