import { assert, describe, it } from "@effect/vitest";
import { Schema } from "effect";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fromComponent, fromInteraction, fromMessage } from "./mapping.ts";

const Fixtures = Schema.Array(
  Schema.Struct({ case: Schema.String, payload: Schema.Unknown, expected: Schema.Unknown }),
);

const fixtures = (file: string) =>
  Schema.decodeSync(Schema.fromJsonString(Fixtures))(
    readFileSync(join(import.meta.dirname, "fixtures", file), "utf8"),
  );

describe("dfx → Invocation mapping", () => {
  it.each(fixtures("message-create.json"))("MESSAGE_CREATE: $case", (fixture) => {
    assert.deepStrictEqual(fromMessage(fixture.payload), fixture.expected);
  });

  it.each(fixtures("interaction-create.json"))("INTERACTION_CREATE: $case", (fixture) => {
    assert.deepStrictEqual(fromInteraction(fixture.payload), fixture.expected);
  });

  it.each(fixtures("component-interaction.json"))("INTERACTION_CREATE click: $case", (fixture) => {
    assert.deepStrictEqual(fromComponent(fixture.payload), fixture.expected);
  });
});
