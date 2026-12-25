import type { BotCommand } from "../invocation/BotCommand.ts";
import { type Bot, Invocation } from "../invocation/Invocation.ts";
import type { Message } from "../invocation/Message.ts";
import { expected } from "../invocation/expected.ts";
import { addQuote, deleteQuote, quoteRatio } from "../quotes/manage.ts";
import { addUsageReply, deleteUsageReply } from "../quotes/replies.ts";
import { showByNumber, showRandom, showSearch } from "../quotes/show.ts";
import { Effect } from "effect";

type UsageOf = Extract<BotCommand, { _tag: "Usage" }>["of"];

const usageReplies: Record<UsageOf, (bot: Bot) => Message> = {
  QuoteAdd: addUsageReply,
  QuoteDelete: deleteUsageReply,
};

const usage = (of: UsageOf) =>
  Effect.gen(function* () {
    const invocation = yield* Invocation;

    return yield* expected(usageReplies[of](invocation.bot));
  });

export const handle = (command: BotCommand) => {
  switch (command._tag) {
    case "QuoteRandom":
      return showRandom();
    case "QuoteByNumber":
      return showByNumber(command.number);
    case "QuoteSearch":
      return showSearch(command.words);
    case "QuoteAdd":
      return addQuote(command.words, command.authorId);
    case "QuoteDelete":
      return deleteQuote(command.number);
    case "QuoteRatio":
      return quoteRatio(command.memberId);
    case "Usage":
      return usage(command.of);
  }
};
