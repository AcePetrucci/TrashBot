import type { Option } from "effect";
import type { Bot, Member, ServerInfo } from "../invocation/Invocation.ts";
import { embedMessage, textPlacement } from "../invocation/Message.ts";
import { errorReply, serverAuthor } from "../invocation/replies.ts";
import { QUOTE_LIMIT } from "./limits.ts";
import type { Quote } from "../persistence/Quotes.ts";

export const REDACTED = "[REDACTED]";

export const quoteLine = (quote: Quote) =>
  `#${quote.number}: ${quote.deletedAt === null ? quote.text : REDACTED}`;

export const authorLine = (author: Option.Option<Member>, bot: Bot) => {
  if (author._tag === "None") {
    return { name: REDACTED, iconUrl: bot.avatarUrl };
  }

  return { name: author.value.displayName, iconUrl: author.value.avatarUrl };
};

export const quoteEmbed = (quote: Quote, author: Option.Option<Member>, bot: Bot) => ({
  author: authorLine(author, bot),
  ...textPlacement(quoteLine(quote)),
  timestamp: quote.createdAt,
});

export const quoteReply = (quote: Quote, author: Option.Option<Member>, bot: Bot) =>
  embedMessage(quoteEmbed(quote, author, bot));

export const noQuotesReply = (bot: Bot) =>
  errorReply(bot, "This Server has no Quotes yet. Add one with `!addquote <words> - @author`.");

export const unknownNumberReply = (bot: Bot, number: number) =>
  errorReply(bot, `There is no Quote #${number}.`);

export const noMatchReply = (bot: Bot, words: string) =>
  errorReply(bot, `No Quote contains "${words}".`);

export const addedReply = (quote: Quote, author: Option.Option<Member>, bot: Bot) =>
  embedMessage({ ...quoteEmbed(quote, author, bot), footer: `Added Quote #${quote.number}` });

export const addUsageReply = (bot: Bot) =>
  errorReply(
    bot,
    "Use `!addquote <words> - @author`. Example: `!addquote This bot is truly trash - @Ann`",
  );

export const tooLongReply = (bot: Bot, length: number) =>
  errorReply(bot, `A Quote can have at most ${QUOTE_LIMIT} characters. This one has ${length}.`);

export const deletedReply = (server: ServerInfo, number: number) =>
  embedMessage({ author: serverAuthor(server), ...textPlacement(`Deleted Quote #${number}.`) });

export const alreadyDeletedReply = (bot: Bot, number: number) =>
  errorReply(bot, `Quote #${number} is already deleted.`);

export const deleteUsageReply = (bot: Bot) =>
  errorReply(bot, "Use `!dquote <number>`. Example: `!dquote 12`");

const quotesWord = (count: number) => (count === 1 ? "Quote" : "Quotes");

interface RatioCounts {
  readonly author: number;
  readonly total: number;
}

const sharePercent = (counts: RatioCounts) => {
  if (counts.author === 0) {
    return "0";
  }

  return ((counts.author / counts.total) * 100).toFixed(2);
};

export const ratioReply = (member: Option.Option<Member>, bot: Bot, counts: RatioCounts) => {
  const author = authorLine(member, bot);
  const share = sharePercent(counts);

  return embedMessage({
    author,
    fields: [
      {
        name: "Quotes",
        value: `${author.name} has ${counts.author} ${quotesWord(counts.author)} out of ${counts.total}.`,
      },
      { name: "Share", value: `${author.name} has ${share}% of this Server's Quotes.` },
    ],
  });
};
