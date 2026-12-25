import type { Option } from "effect";
import type { Bot, Member } from "../invocation/Invocation.ts";
import { embedMessage } from "../invocation/Message.ts";
import { errorReply } from "../invocation/replies.ts";
import type { Quote } from "../persistence/Quotes.ts";

export const REDACTED = "[REDACTED]";

const TITLE_LIMIT = 256;

export const quoteLine = (quote: Quote) =>
  `#${quote.number}: ${quote.deletedAt === null ? quote.text : REDACTED}`;

export const authorLine = (author: Option.Option<Member>, bot: Bot) => {
  if (author._tag === "None") {
    return { name: REDACTED, iconUrl: bot.avatarUrl };
  }

  return { name: author.value.displayName, iconUrl: author.value.avatarUrl };
};

export const quoteEmbed = (quote: Quote, author: Option.Option<Member>, bot: Bot) => {
  const line = quoteLine(quote);
  const placement = line.length < TITLE_LIMIT ? { title: line } : { description: line };

  return { author: authorLine(author, bot), ...placement, timestamp: quote.createdAt };
};

export const quoteReply = (quote: Quote, author: Option.Option<Member>, bot: Bot) =>
  embedMessage(quoteEmbed(quote, author, bot));

export const noQuotesReply = (bot: Bot) =>
  errorReply(bot, "This Server has no Quotes yet. Add one with `!addquote <words> - @author`.");

export const unknownNumberReply = (bot: Bot, number: number) =>
  errorReply(bot, `There is no Quote #${number}.`);

export const noMatchReply = (bot: Bot, words: string) =>
  errorReply(bot, `No Quote contains "${words}".`);
