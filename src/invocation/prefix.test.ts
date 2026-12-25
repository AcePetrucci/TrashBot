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
