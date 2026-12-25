import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { classifyList } from "./fly.ts";

describe("classifyList", () => {
  it.effect("reads the one Machine and its state", () =>
    Effect.gen(function* () {
      const machine = yield* classifyList({
        exitCode: 0,
        stdout: JSON.stringify([{ id: "abc123", state: "started", region: "iad" }]),
        stderr: "",
      });

      assert.deepStrictEqual(machine, { _tag: "Machine", id: "abc123", state: "started" });
    }),
  );

  it.effect("skips an app with no Machine", () =>
    Effect.gen(function* () {
      const none = yield* classifyList({ exitCode: 0, stdout: "[]", stderr: "" });

      assert.deepStrictEqual(none, { _tag: "NoMachine" });
    }),
  );

  it.effect("skips an app that does not exist", () =>
    Effect.gen(function* () {
      const none = yield* classifyList({
        exitCode: 1,
        stdout: "",
        stderr: 'Error: failed to list machines: Could not find App "trashbot"',
      });

      assert.deepStrictEqual(none, { _tag: "NoApp" });
    }),
  );

  it.effect.each(["Error: You must be logged in to do this.", "Error: unexpected server error"])(
    "refuses any other flyctl error: %s",
    (stderr) =>
      Effect.gen(function* () {
        const refused = yield* classifyList({ exitCode: 1, stdout: "", stderr }).pipe(Effect.flip);

        assert.strictEqual(refused._tag, "FlyRefused");
      }),
  );

  it.effect("refuses more than one Machine", () =>
    Effect.gen(function* () {
      const refused = yield* classifyList({
        exitCode: 0,
        stdout: JSON.stringify([
          { id: "a", state: "started" },
          { id: "b", state: "stopped" },
        ]),
        stderr: "",
      }).pipe(Effect.flip);

      assert.strictEqual(refused._tag, "FlyRefused");
    }),
  );
});
