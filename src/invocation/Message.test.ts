import { assert, describe, it } from "@effect/vitest";
import { textPlacement } from "./Message.ts";

describe("textPlacement", () => {
  it("puts a short text with no mention in the title", () => {
    assert.deepStrictEqual(textPlacement("Deleted `!dance`."), { title: "Deleted `!dance`." });
  });

  it("puts a text with a mention in the description as a heading", () => {
    assert.deepStrictEqual(textPlacement("thanks <@1>"), { description: "### thanks <@1>" });
  });

  it("puts a text of 256 characters or more in the description as a heading", () => {
    const text = "y".repeat(256);

    assert.deepStrictEqual(textPlacement(text), { description: `### ${text}` });
  });

  it("makes each line a heading and keeps blank lines blank", () => {
    assert.deepStrictEqual(textPlacement("one <@1>\n\ntwo\n  \nthree"), {
      description: "### one <@1>\n\n### two\n  \n### three",
    });
  });

  it("cuts a heading description at 4096 characters", () => {
    const { description } = textPlacement(`<@1> ${"y".repeat(4096)}`);

    assert.strictEqual(description?.length, 4096);
    assert.isTrue(description?.startsWith("### <@1> y"));
    assert.isTrue(description?.endsWith("y…"));
  });
});
