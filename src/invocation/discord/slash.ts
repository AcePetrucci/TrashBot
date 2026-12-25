import { Discord } from "dfx";

const { SUB_COMMAND, STRING, INTEGER } = Discord.ApplicationCommandOptionType;
const { GUILD } = Discord.InteractionContextType;

export const QUOTE_TEXT_LIMIT = 4000;

export const definitions = [
  {
    name: "quote",
    description: "Quotes of this Server",
    contexts: [GUILD],
    options: [
      { type: SUB_COMMAND, name: "random", description: "Show a random Quote" },
      {
        type: SUB_COMMAND,
        name: "search-by-index",
        description: "Show a Quote by its number",
        options: [
          {
            type: INTEGER,
            name: "number",
            description: "The Quote Number",
            required: true,
            min_value: 1,
          },
        ],
      },
      {
        type: SUB_COMMAND,
        name: "search-by-text",
        description: "Show a random Quote with these words",
        options: [
          {
            type: STRING,
            name: "text",
            description: "Words the Quote contains",
            required: true,
            max_length: QUOTE_TEXT_LIMIT,
          },
        ],
      },
    ],
  },
] as const;
