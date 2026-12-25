import type { BotCommand } from "../invocation/BotCommand.ts";
import { showByNumber, showRandom, showSearch } from "../quotes/show.ts";

export const handle = (command: BotCommand) => {
  switch (command._tag) {
    case "QuoteRandom":
      return showRandom();
    case "QuoteByNumber":
      return showByNumber(command.number);
    case "QuoteSearch":
      return showSearch(command.words);
  }
};
