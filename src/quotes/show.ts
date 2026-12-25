import { Effect, Option } from "effect";
import { ExpectedError, Invocation } from "../invocation/Invocation.ts";
import type { Message } from "../invocation/Message.ts";
import { type Quote, Quotes } from "../persistence/Quotes.ts";
import { noMatchReply, noQuotesReply, quoteReply, unknownNumberReply } from "./replies.ts";

const expected = (reply: Message) => Effect.fail(new ExpectedError({ reply }));

const show = Effect.fnUntraced(function* (quote: Quote) {
  const invocation = yield* Invocation;
  const author = yield* invocation.member(quote.authorId);

  yield* invocation.reply(quoteReply(quote, author, invocation.bot));
});

export const showRandom = Effect.fn("showRandom")(function* () {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;
  const quote = yield* quotes.random(invocation.serverId);

  if (Option.isNone(quote)) {
    return yield* expected(noQuotesReply(invocation.bot));
  }

  yield* show(quote.value);
});

export const showByNumber = Effect.fn("showByNumber")(function* (number: number) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;
  const quote = yield* quotes.byNumber(invocation.serverId, number);

  if (Option.isNone(quote)) {
    return yield* expected(unknownNumberReply(invocation.bot, number));
  }

  yield* show(quote.value);
});

export const showSearch = Effect.fn("showSearch")(function* (words: string) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;

  if ((yield* quotes.liveCount(invocation.serverId)) === 0) {
    return yield* expected(noQuotesReply(invocation.bot));
  }

  const quote = yield* quotes.search(invocation.serverId, words);

  if (Option.isNone(quote)) {
    return yield* expected(noMatchReply(invocation.bot, words));
  }

  yield* show(quote.value);
});
