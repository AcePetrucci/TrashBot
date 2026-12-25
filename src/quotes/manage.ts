import { Effect } from "effect";
import { Invocation } from "../invocation/Invocation.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { expected } from "../invocation/expected.ts";
import { QUOTE_LIMIT } from "./limits.ts";
import {
  addedReply,
  addUsageReply,
  alreadyDeletedReply,
  deletedReply,
  noQuotesReply,
  ratioReply,
  tooLongReply,
  unknownNumberReply,
} from "./replies.ts";

export const addQuote = Effect.fn("addQuote")(function* (words: string, authorId: string) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;

  if (words === "") {
    return yield* expected(addUsageReply(invocation.bot));
  }

  if (words.length > QUOTE_LIMIT) {
    return yield* expected(tooLongReply(invocation.bot, words.length));
  }

  const author = yield* invocation.member(authorId);
  const quote = yield* quotes.add({ serverId: invocation.serverId, authorId, text: words });

  yield* invocation.reply(addedReply(quote, author, invocation.bot));
});

export const deleteQuote = Effect.fn("deleteQuote")(function* (number: number) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;
  const outcome = yield* quotes.remove(invocation.serverId, number);

  if (outcome === "missing") {
    return yield* expected(unknownNumberReply(invocation.bot, number));
  }

  if (outcome === "alreadyDeleted") {
    return yield* expected(alreadyDeletedReply(invocation.bot, number));
  }

  yield* invocation.reply(deletedReply(yield* invocation.server, number));
});

export const quoteRatio = Effect.fn("quoteRatio")(function* (memberId: string | null) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;
  const authorId = memberId ?? invocation.senderId;
  const counts = yield* quotes.ratio(invocation.serverId, authorId);

  if (counts.total === 0) {
    return yield* expected(noQuotesReply(invocation.bot));
  }

  const member = yield* invocation.member(authorId);

  yield* invocation.reply(ratioReply(member, invocation.bot, counts));
});
