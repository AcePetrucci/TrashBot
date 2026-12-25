import type { BotCommand } from "./BotCommand.ts";

const GATE = /^!\p{L}/u;
const QUOTE_NUMBER = /^#?(\d{1,15})$/u;

export const splitPrefix = (content: string) => {
  if (!GATE.test(content)) {
    return null;
  }

  const body = content.slice(1);
  const name = body.split(/\s/u, 1)[0] ?? "";

  return { name: name.toLowerCase(), rest: body.slice(name.length) };
};

const parseQuote = (argument: string): BotCommand => {
  if (argument === "") {
    return { _tag: "QuoteRandom" };
  }

  const number = QUOTE_NUMBER.exec(argument)?.[1];

  if (number !== undefined) {
    return { _tag: "QuoteByNumber", number: Number(number) };
  }

  return { _tag: "QuoteSearch", words: argument };
};

export const parsePrefix = (content: string) => {
  const split = splitPrefix(content);

  if (split === null) {
    return null;
  }

  if (split.name === "quote") {
    return parseQuote(split.rest.trim());
  }

  return null;
};
