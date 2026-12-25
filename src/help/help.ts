import { Effect } from "effect";
import { Invocation } from "../invocation/Invocation.ts";
import { embedMessage } from "../invocation/Message.ts";

const QUOTES = [
  "!quote: a random Quote",
  "!quote 12: Quote #12",
  "!quote <words>: a random Quote with these words",
  "!addquote <words> - @author: add a Quote",
  "!dquote 12: delete Quote #12 (also !delquote)",
  "!quotelist: all Quotes",
  "!quoteratio [@member]: a member's share of the Quotes",
].join("\n");

const CUSTOM_COMMANDS = [
  "!<name> [values]: run a Custom Command",
  "!addcommand <name> - <text>: add one; ${word} in the text takes a value",
  "!dcommand <name>: delete one (also !delcommand)",
  "!commandlist: all Custom Commands",
].join("\n");

const helpReply = embedMessage({
  title: "TrashBot help",
  fields: [
    { name: "Quotes", value: QUOTES },
    { name: "Custom Commands", value: CUSTOM_COMMANDS },
  ],
  footer: "Every command also works as /quote, /command and /trash.",
});

export const showHelp = Effect.fn("showHelp")(function* () {
  const invocation = yield* Invocation;

  yield* invocation.reply(helpReply);
});
