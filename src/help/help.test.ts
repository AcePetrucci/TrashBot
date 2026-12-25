import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { handle, isInvocation } from "../botCommands/handle.ts";
import { runInvocation } from "../invocation/run.ts";
import { input, replies, testLayer } from "../invocation/testing.ts";

describe("help", () => {
  it.effect("shows the help embed", () =>
    Effect.gen(function* () {
      yield* runInvocation(handle, isInvocation)(yield* input({ _tag: "Help" }));
      const embed = (yield* replies)[0]?.embeds?.[0];

      assert.deepStrictEqual(embed, {
        title: "TrashBot help",
        fields: [
          {
            name: "Quotes",
            value: [
              "!quote: a random Quote",
              "!quote 12: Quote #12",
              "!quote <words>: a random Quote with these words",
              "!addquote <words> - @author: add a Quote",
              "!dquote 12: delete Quote #12 (also !delquote)",
              "!quotelist: all Quotes",
              "!quoteratio [@member]: a member's share of the Quotes",
            ].join("\n"),
          },
          {
            name: "Custom Commands",
            value: [
              "!<name> [values]: run a Custom Command",
              "!addcommand <name> - <text>: add one; ${word} in the text takes a value",
              "!dcommand <name>: delete one (also !delcommand)",
              "!commandlist: all Custom Commands",
            ].join("\n"),
          },
        ],
        footer: "Every command also works as /quote, /command and /trash.",
      });
    }).pipe(Effect.provide(testLayer())),
  );
});
