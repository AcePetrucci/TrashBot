export type BotCommand =
  | { readonly _tag: "QuoteRandom" }
  | { readonly _tag: "QuoteByNumber"; readonly number: number }
  | { readonly _tag: "QuoteSearch"; readonly words: string }
  | { readonly _tag: "QuoteAdd"; readonly words: string; readonly authorId: string }
  | { readonly _tag: "QuoteDelete"; readonly number: number }
  | { readonly _tag: "QuoteRatio"; readonly memberId: string | null }
  | { readonly _tag: "Usage"; readonly of: "QuoteAdd" | "QuoteDelete" };

const names: Record<Exclude<BotCommand["_tag"], "Usage">, string> = {
  QuoteRandom: "quote.random",
  QuoteByNumber: "quote.number",
  QuoteSearch: "quote.search",
  QuoteAdd: "quote.add",
  QuoteDelete: "quote.delete",
  QuoteRatio: "quote.ratio",
};

export const botCommandName = (command: BotCommand) => {
  if (command._tag === "Usage") {
    return names[command.of];
  }

  return names[command._tag];
};
