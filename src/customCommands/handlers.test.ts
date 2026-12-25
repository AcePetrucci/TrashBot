import { assert, describe, it } from "@effect/vitest";
import { Effect, Logger, Ref } from "effect";
import { handle, isInvocation } from "../botCommands/handle.ts";
import type { BotCommand } from "../invocation/BotCommand.ts";
import { runInvocation } from "../invocation/run.ts";
import { bot, input, replies, SERVER, TestDiscord, testLayer } from "../invocation/testing.ts";
import { CustomCommands } from "../persistence/CustomCommands.ts";

const ICON = "https://cdn.example/server.png";

const invoke = (command: BotCommand) =>
  Effect.gen(function* () {
    yield* runInvocation(handle, isInvocation)(yield* input(command));
    const sent = yield* replies;

    return sent[sent.length - 1];
  });

const embedOf = (command: BotCommand) =>
  Effect.map(invoke(command), (message) => message?.embeds?.[0]);

const seed = (name: string, text: string) =>
  Effect.gen(function* () {
    const commands = yield* CustomCommands;
    yield* commands.add({ serverId: SERVER, name, creatorId: "300000000000000010", text });
  });

const runCommand = (name: string, values = "", silentIfMissing = true): BotCommand => ({
  _tag: "CommandRun",
  name,
  values,
  silentIfMissing,
});

const run = <A, E, R>(effect: Effect.Effect<A, E, R>) => effect.pipe(Effect.provide(testLayer()));

describe("!<name>", () => {
  it.effect("answers with the Custom Command embed", () =>
    run(
      Effect.gen(function* () {
        yield* seed("Dance", "**moves** <:party:123>");
        const embed = yield* embedOf(runCommand("dance"));

        assert.deepStrictEqual(embed, {
          author: { name: "Command: !Dance", iconUrl: ICON },
          timestamp: "1970-01-01T00:00:00.000Z",
          title: "**moves** <:party:123>",
        });
      }),
    ),
  );

  it.effect("puts a filled text with a mention in the description", () =>
    run(
      Effect.gen(function* () {
        yield* seed("slap", "${who} slaps ${target}");
        const embed = yield* embedOf(runCommand("slap", "Big John, <@1>"));

        assert.strictEqual(embed?.description, "Big John slaps <@1>");
        assert.isUndefined(embed?.title);
      }),
    ),
  );

  it.effect("puts a text of 256 characters or more in the description", () =>
    run(
      Effect.gen(function* () {
        yield* seed("short", "y".repeat(255));
        yield* seed("long", "y".repeat(256));
        const short = yield* embedOf(runCommand("short"));
        const long = yield* embedOf(runCommand("long"));

        assert.strictEqual(short?.title?.length, 255);
        assert.isUndefined(short?.description);
        assert.strictEqual(long?.description?.length, 256);
        assert.isUndefined(long?.title);
      }),
    ),
  );

  it.effect("shows a direct image link as the embed image", () =>
    run(
      Effect.gen(function* () {
        yield* seed("gif", "https://example.com/a/Dance.GIF?size=2");
        const embed = yield* embedOf(runCommand("gif"));

        assert.strictEqual(embed?.imageUrl, "https://example.com/a/Dance.GIF?size=2");
        assert.isUndefined(embed?.description);
        assert.isUndefined(embed?.title);
      }),
    ),
  );

  it.effect("sends one link that is not a direct image as plain content", () =>
    run(
      Effect.gen(function* () {
        yield* seed("tenor", "https://tenor.com/view/dance-12345");
        const message = yield* invoke(runCommand("tenor"));

        assert.deepStrictEqual(message, { content: "https://tenor.com/view/dance-12345" });
      }),
    ),
  );

  it.effect("sends a one-link text over 2000 characters as an embed", () =>
    run(
      Effect.gen(function* () {
        const link = `https://example.com/${"a".repeat(2001)}`;
        yield* seed("long", link);
        const message = yield* invoke(runCommand("long"));

        assert.isUndefined(message?.content);
        assert.strictEqual(message?.embeds?.[0]?.description, link);
      }),
    ),
  );

  it.effect("fills placeholders and applies the image rule to the filled text", () =>
    run(
      Effect.gen(function* () {
        yield* seed("slap", "${who} slaps ${target}");
        yield* seed("show", "${link}");
        const slap = yield* embedOf(runCommand("slap", "Big John, Ann"));
        const show = yield* embedOf(runCommand("show", "https://example.com/x.png"));

        assert.strictEqual(slap?.title, "Big John slaps Ann");
        assert.strictEqual(show?.imageUrl, "https://example.com/x.png");
      }),
    ),
  );

  it.effect("places the filled text, not the stored text", () =>
    run(
      Effect.gen(function* () {
        yield* seed("echo", "${words}");
        const embed = yield* embedOf(runCommand("echo", "y".repeat(256)));

        assert.strictEqual(embed?.description, "y".repeat(256));
        assert.isUndefined(embed?.title);
      }),
    ),
  );

  it.effect("answers missing values with the usage text", () =>
    run(
      Effect.gen(function* () {
        yield* seed("slap", "${who} slaps ${target}");
        const embed = yield* embedOf(runCommand("slap", "Ann"));

        assert.strictEqual(embed?.description, "Use `!slap <who>, <target>`.");
        assert.deepStrictEqual(embed?.author, { name: bot.name, iconUrl: bot.avatarUrl });
      }),
    ),
  );

  it.effect("cuts a filled text over 4096 characters at 4096 with …", () =>
    run(
      Effect.gen(function* () {
        yield* seed("long", "${x}");
        const embed = yield* embedOf(runCommand("long", "y".repeat(5000)));

        assert.strictEqual(embed?.description?.length, 4096);
        assert.isTrue(embed?.description?.endsWith("y…"));
      }),
    ),
  );

  it.effect("gives no reply and no log line for an unknown !word", () => {
    const lines: Array<string> = [];

    return run(
      Effect.gen(function* () {
        const test = yield* TestDiscord;
        yield* invoke(runCommand("nothing"));

        assert.deepStrictEqual(yield* Ref.get(test.events), []);
        assert.isFalse(lines.some((line) => line.includes("message=invocation")));
      }).pipe(
        Effect.provide(
          Logger.layer([
            Logger.make((options) => {
              lines.push(Logger.formatLogFmt.log(options));
            }),
          ]),
        ),
      ),
    );
  });

  it.effect(
    "on a copy sends no maintenance reply for an unknown !word, and one for a known one",
    () =>
      Effect.gen(function* () {
        const test = yield* TestDiscord;
        yield* seed("dance", "x");
        yield* invoke(runCommand("nothing"));
        assert.deepStrictEqual(yield* Ref.get(test.events), []);

        yield* invoke(runCommand("dance"));
        assert.deepStrictEqual(yield* Ref.get(test.events), ["maintenance"]);
      }).pipe(Effect.provide(testLayer("copy"))),
  );

  it.effect("answers an unknown name on Slash", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf(runCommand("dance", "", false));

        assert.strictEqual(
          embed?.description,
          "There is no Custom Command `!dance` in this Server.",
        );
      }),
    ),
  );
});

describe("!addcommand", () => {
  it.effect("answers with the new embed, placeholders raw, and the footer", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandAdd", name: "slap", text: "${who} slaps" });

        assert.deepStrictEqual(embed, {
          author: { name: "Command: !slap", iconUrl: ICON },
          timestamp: "1970-01-01T00:00:00.000Z",
          title: "${who} slaps",
          footer: "Added `!slap`",
        });
      }),
    ),
  );

  it.effect("always answers with an embed, also for one link", () =>
    run(
      Effect.gen(function* () {
        const message = yield* invoke({
          _tag: "CommandAdd",
          name: "tenor",
          text: "https://tenor.com/view/x",
        });

        assert.strictEqual(message?.embeds?.[0]?.footer, "Added `!tenor`");
        assert.isUndefined(message?.content);
      }),
    ),
  );

  it.effect("refuses a name that exists, without case", () =>
    run(
      Effect.gen(function* () {
        yield* seed("dance", "x");
        const embed = yield* embedOf({ _tag: "CommandAdd", name: "Dance", text: "y" });

        assert.strictEqual(
          embed?.description,
          "`!Dance` already exists. To change it, delete it with `!dcommand Dance` and add it again.",
        );
      }),
    ),
  );

  it.effect.each(["1dance", "da nce", "dance!", "d".repeat(33)])("refuses the name %s", (name) =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandAdd", name, text: "x" });

        assert.strictEqual(
          embed?.description,
          "A name starts with a letter, has at most 32 characters, and has no spaces and no `!`.",
        );
      }),
    ),
  );

  it.effect("accepts a name of 32 characters in any script", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandAdd", name: `ç${"d".repeat(31)}`, text: "x" });

        assert.strictEqual(embed?.footer, `Added \`!ç${"d".repeat(31)}\``);
      }),
    ),
  );

  it.effect.each(["quote", "Trash", "DELCOMMAND"])("refuses the Bot Command name %s", (name) =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandAdd", name, text: "x" });

        assert.strictEqual(
          embed?.description,
          `\`!${name}\` is a TrashBot command. Choose another name.`,
        );
      }),
    ),
  );

  it.effect("refuses more than 4096 characters", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandAdd", name: "x", text: "y".repeat(4200) });
        const edge = yield* embedOf({ _tag: "CommandAdd", name: "x", text: "y".repeat(4097) });

        assert.strictEqual(
          embed?.description,
          "A Custom Command can have at most 4096 characters. This one has 4200.",
        );
        assert.strictEqual(
          edge?.description,
          "A Custom Command can have at most 4096 characters. This one has 4097.",
        );
      }),
    ),
  );

  it.effect("answers bad syntax, and an empty text, with the usage text", () =>
    run(
      Effect.gen(function* () {
        const usage = yield* embedOf({ _tag: "Usage", of: "CommandAdd" });
        const empty = yield* embedOf({ _tag: "CommandAdd", name: "x", text: "" });
        const text =
          "Use `!addcommand <name> - <text>`. Example: `!addcommand dance - https://example.com/dance.gif`";

        assert.strictEqual(usage?.description, text);
        assert.strictEqual(empty?.description, text);
      }),
    ),
  );
});

describe("!dcommand", () => {
  it.effect("removes the Custom Command and answers with the Server's name and icon", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* seed("dance", "x");
        const embed = yield* embedOf({ _tag: "CommandDelete", name: "DANCE" });

        assert.deepStrictEqual(embed, {
          author: { name: "Test Server", iconUrl: ICON },
          description: "Deleted `!DANCE`.",
        });
        assert.isFalse(yield* commands.remove(SERVER, "dance"));
      }),
    ),
  );

  it.effect("answers an unknown name", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "CommandDelete", name: "dance" });

        assert.strictEqual(
          embed?.description,
          "There is no Custom Command `!dance` in this Server.",
        );
      }),
    ),
  );

  it.effect("answers no name with the usage text", () =>
    run(
      Effect.gen(function* () {
        const embed = yield* embedOf({ _tag: "Usage", of: "CommandDelete" });

        assert.strictEqual(
          embed?.description,
          "Use `!dcommand <name>`. Example: `!dcommand dance`",
        );
      }),
    ),
  );
});
