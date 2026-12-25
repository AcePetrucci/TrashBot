import { Effect } from "effect";
import { addCommand, deleteCommand, exists, runCommand } from "../customCommands/handlers.ts";
import {
  addUsageReply as addCommandUsageReply,
  deleteUsageReply as deleteCommandUsageReply,
} from "../customCommands/replies.ts";
import { showHelp } from "../help/help.ts";
import { exportList, showList } from "../lists/lists.ts";
import type { BotCommand } from "../invocation/BotCommand.ts";
import { expected } from "../invocation/expected.ts";
import { type Bot, Invocation } from "../invocation/Invocation.ts";
import type { Message } from "../invocation/Message.ts";
import { addQuote, deleteQuote, quoteRatio } from "../quotes/manage.ts";
import { addUsageReply, deleteUsageReply } from "../quotes/replies.ts";
import { showByNumber, showRandom, showSearch } from "../quotes/show.ts";

type UsageOf = Extract<BotCommand, { _tag: "Usage" }>["of"];

const usageReplies: Record<UsageOf, (bot: Bot) => Message> = {
  QuoteAdd: addUsageReply,
  QuoteDelete: deleteUsageReply,
  CommandAdd: addCommandUsageReply,
  CommandDelete: deleteCommandUsageReply,
};

const usage = (of: UsageOf) =>
  Effect.gen(function* () {
    const invocation = yield* Invocation;

    return yield* expected(usageReplies[of](invocation.bot));
  });

export const isInvocation = (command: BotCommand, serverId: string) => {
  if (command._tag !== "CommandRun" || !command.silentIfMissing) {
    return Effect.succeed(true);
  }

  return exists(serverId, command.name).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Custom Command lookup failed").pipe(
        Effect.annotateLogs({ server: serverId, error: error._tag }),
        Effect.as(false),
      ),
    ),
  );
};

export const handle = Effect.fn("handle")(function* (command: BotCommand) {
  switch (command._tag) {
    case "QuoteRandom":
      return yield* showRandom();
    case "QuoteByNumber":
      return yield* showByNumber(command.number);
    case "QuoteSearch":
      return yield* showSearch(command.words);
    case "QuoteAdd":
      return yield* addQuote(command.words, command.authorId);
    case "QuoteDelete":
      return yield* deleteQuote(command.number);
    case "QuoteRatio":
      return yield* quoteRatio(command.memberId);
    case "CommandRun":
      return yield* runCommand(command.name, command.values, command.silentIfMissing);
    case "CommandAdd":
      return yield* addCommand(command.name, command.text);
    case "CommandDelete":
      return yield* deleteCommand(command.name);
    case "Help":
      return yield* showHelp();
    case "List":
      return yield* showList(command.list, command.page);
    case "ListExport":
      return yield* exportList(command.list);
    case "Usage":
      return yield* usage(command.of);
  }
});
