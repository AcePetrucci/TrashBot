export type ListName = "quotes" | "commands";

export type BotCommand =
  | { readonly _tag: "QuoteRandom" }
  | { readonly _tag: "QuoteByNumber"; readonly number: number }
  | { readonly _tag: "QuoteSearch"; readonly words: string }
  | { readonly _tag: "QuoteAdd"; readonly words: string; readonly authorId: string }
  | { readonly _tag: "QuoteDelete"; readonly number: number }
  | { readonly _tag: "QuoteRatio"; readonly memberId: string | null }
  | {
      readonly _tag: "CommandRun";
      readonly name: string;
      readonly values: string;
      readonly silentIfMissing: boolean;
    }
  | { readonly _tag: "CommandAdd"; readonly name: string; readonly text: string }
  | { readonly _tag: "CommandDelete"; readonly name: string }
  | { readonly _tag: "Help" }
  | { readonly _tag: "List"; readonly list: ListName; readonly page: number }
  | { readonly _tag: "ListExport"; readonly list: ListName }
  | {
      readonly _tag: "Usage";
      readonly of: "QuoteAdd" | "QuoteDelete" | "CommandAdd" | "CommandDelete";
    };

const listNames: Record<ListName, string> = { quotes: "quote.list", commands: "command.list" };

const names: Record<Exclude<BotCommand["_tag"], "Usage" | "List" | "ListExport">, string> = {
  QuoteRandom: "quote.random",
  QuoteByNumber: "quote.number",
  QuoteSearch: "quote.search",
  QuoteAdd: "quote.add",
  QuoteDelete: "quote.delete",
  QuoteRatio: "quote.ratio",
  CommandRun: "command.run",
  CommandAdd: "command.add",
  CommandDelete: "command.delete",
  Help: "help",
};

export const botCommandName = (command: BotCommand) => {
  if (command._tag === "Usage") {
    return names[command.of];
  }

  if (command._tag === "List") {
    return listNames[command.list];
  }

  if (command._tag === "ListExport") {
    return `${listNames[command.list]}.export`;
  }

  return names[command._tag];
};

export const BOT_COMMAND_NAMES: ReadonlySet<string> = new Set([
  "quote",
  "addquote",
  "dquote",
  "delquote",
  "quotelist",
  "quoteratio",
  "addcommand",
  "dcommand",
  "delcommand",
  "commandlist",
  "trash",
]);
