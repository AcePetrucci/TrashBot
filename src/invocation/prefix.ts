import type { BotCommand } from "./BotCommand.ts";

const GATE = /^!\p{L}/u;
const QUOTE_NUMBER = /^#?(\d{1,15})$/u;
const AUTHOR_SEPARATOR = " - ";
const ONE_MENTION = /^<@!?(\d+)>$/u;
const FIRST_MENTION = /<@!?(\d+)>/u;

export const splitPrefix = (content: string) => {
  if (!GATE.test(content)) {
    return null;
  }

  const body = content.slice(1);
  const name = body.split(/\s/u, 1)[0] ?? "";

  return { name: name.toLowerCase(), rest: body.slice(name.length) };
};

const parseQuote = (argument: string) => {
  if (argument === "") {
    return { _tag: "QuoteRandom" } satisfies BotCommand;
  }

  const number = QUOTE_NUMBER.exec(argument)?.[1];

  if (number !== undefined) {
    return { _tag: "QuoteByNumber", number: Number(number) } satisfies BotCommand;
  }

  return { _tag: "QuoteSearch", words: argument } satisfies BotCommand;
};

const parseAddQuote = (argument: string) => {
  const separator = argument.lastIndexOf(AUTHOR_SEPARATOR);

  if (separator === -1) {
    return { _tag: "Usage", of: "QuoteAdd" } satisfies BotCommand;
  }

  const words = argument.slice(0, separator).trim();
  const authorId = ONE_MENTION.exec(
    argument.slice(separator + AUTHOR_SEPARATOR.length).trim(),
  )?.[1];

  if (authorId === undefined) {
    return { _tag: "Usage", of: "QuoteAdd" } satisfies BotCommand;
  }

  if (words === "") {
    return { _tag: "Usage", of: "QuoteAdd" } satisfies BotCommand;
  }

  return { _tag: "QuoteAdd", words, authorId } satisfies BotCommand;
};

const parseDeleteQuote = (argument: string) => {
  const number = QUOTE_NUMBER.exec(argument)?.[1];

  if (number === undefined) {
    return { _tag: "Usage", of: "QuoteDelete" } satisfies BotCommand;
  }

  return { _tag: "QuoteDelete", number: Number(number) } satisfies BotCommand;
};

const parseQuoteRatio = (argument: string) =>
  ({
    _tag: "QuoteRatio",
    memberId: FIRST_MENTION.exec(argument)?.[1] ?? null,
  }) satisfies BotCommand;

const COMMAND_SEPARATOR = " - ";

const parseAddCommand = (argument: string) => {
  const name = argument.split(/\s/u, 1)[0] ?? "";
  const after = argument.slice(name.length);
  const separator = after.indexOf(COMMAND_SEPARATOR);

  if (separator === -1) {
    return { _tag: "Usage", of: "CommandAdd" } satisfies BotCommand;
  }

  if (after.slice(0, separator).trim() !== "") {
    return { _tag: "Usage", of: "CommandAdd" } satisfies BotCommand;
  }

  const text = after.slice(separator + COMMAND_SEPARATOR.length).trim();

  if (text === "") {
    return { _tag: "Usage", of: "CommandAdd" } satisfies BotCommand;
  }

  return { _tag: "CommandAdd", name, text } satisfies BotCommand;
};

const parseDeleteCommand = (argument: string) => {
  const tokens = argument.split(/\s+/u).filter((token) => token !== "");
  const [name] = tokens;

  if (name === undefined) {
    return { _tag: "Usage", of: "CommandDelete" } satisfies BotCommand;
  }

  if (tokens.length > 1) {
    return { _tag: "Usage", of: "CommandDelete" } satisfies BotCommand;
  }

  return { _tag: "CommandDelete", name } satisfies BotCommand;
};

const parsers = new Map<string, (argument: string) => BotCommand>([
  ["quote", parseQuote],
  ["addquote", parseAddQuote],
  ["dquote", parseDeleteQuote],
  ["delquote", parseDeleteQuote],
  ["quoteratio", parseQuoteRatio],
  ["addcommand", parseAddCommand],
  ["dcommand", parseDeleteCommand],
  ["delcommand", parseDeleteCommand],
  ["trash", () => ({ _tag: "Help" }) satisfies BotCommand],
  ["quotelist", () => ({ _tag: "List", list: "quotes", page: 0 }) satisfies BotCommand],
  ["commandlist", () => ({ _tag: "List", list: "commands", page: 0 }) satisfies BotCommand],
]);

const HELP_FLAG = "-h";

export const prefixNames = () => [...parsers.keys()];

export const parsePrefix = (content: string) => {
  const split = splitPrefix(content);

  if (split === null) {
    return null;
  }

  const parser = parsers.get(split.name);

  if (parser === undefined) {
    return {
      _tag: "CommandRun",
      name: split.name,
      values: split.rest.trim(),
      silentIfMissing: true,
    } satisfies BotCommand;
  }

  if (split.rest.trim().split(/\s+/u, 1)[0] === HELP_FLAG) {
    return { _tag: "Help" } satisfies BotCommand;
  }

  return parser(split.rest.trim());
};
