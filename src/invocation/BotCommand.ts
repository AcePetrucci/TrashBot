export type BotCommand =
  | { readonly _tag: "QuoteRandom" }
  | { readonly _tag: "QuoteByNumber"; readonly number: number }
  | { readonly _tag: "QuoteSearch"; readonly words: string };

const names: Record<BotCommand["_tag"], string> = {
  QuoteRandom: "quote.random",
  QuoteByNumber: "quote.number",
  QuoteSearch: "quote.search",
};

export const botCommandName = (command: BotCommand) => names[command._tag];
