import { assert, describe, it } from "@effect/vitest";
import { fill, placeholders, usageLine } from "./placeholders.ts";

describe("placeholders", () => {
  it.each([
    ["${banned} has been banned", "Ann, Bob", "Ann, Bob has been banned"],
    ["${banned} has been banned", "", null],
    ["${who} slaps ${target}", "Big John, Ann", "Big John slaps Ann"],
    ["${who} slaps ${target}", "Ann", null],
    ["Hi ${who}! Bye ${who}.", "Ann", "Hi Ann! Bye Ann."],
    ["${a}, ${b}", "1, 2", "1, 2"],
    ["${a}, ${b}", "1, 2, 3", "1, 2"],
    ["${a}, ${b}", "1,", null],
    ["x${a}y${b}z", " p , q ", "xpyqz"],
    ["no placeholders", "ignored values", "no placeholders"],
    ["costs ${n}", "$& and $1", "costs $& and $1"],
    ["${} works", "it", "it works"],
  ])("%j with %j gives %j", (text, input, expected) => {
    assert.strictEqual(fill(text, input), expected);
  });

  it("lists names in the order of first use, once each", () => {
    assert.deepStrictEqual(placeholders("${b} ${a} ${b}"), ["b", "a"]);
  });

  it.each([
    ["ban", "${banned} has been banned", "Use `!ban <banned>`."],
    ["slap", "${who} slaps ${target}", "Use `!slap <who>, <target>`."],
  ])("writes the usage text of !%s", (name, text, expected) => {
    assert.strictEqual(usageLine(name, text), expected);
  });
});
