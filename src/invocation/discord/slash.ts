import { Discord } from "dfx";
import { QUOTE_LIMIT } from "../../quotes/limits.ts";

const { SUB_COMMAND, STRING, INTEGER, USER } = Discord.ApplicationCommandOptionType;
const { GUILD } = Discord.InteractionContextType;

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
            max_length: QUOTE_LIMIT,
          },
        ],
      },
      {
        type: SUB_COMMAND,
        name: "ratio",
        description: "Show a member's share of the Quotes",
        options: [{ type: USER, name: "author", description: "Default: you", required: false }],
      },
      {
        type: SUB_COMMAND,
        name: "add",
        description: "Add a Quote",
        options: [
          {
            type: STRING,
            name: "text",
            description: "What was said",
            required: true,
            max_length: QUOTE_LIMIT,
          },
          { type: USER, name: "author", description: "Who said it", required: true },
        ],
      },
      {
        type: SUB_COMMAND,
        name: "delete",
        description: "Delete a Quote",
        options: [
          {
            type: INTEGER,
            name: "number",
            description: "The Quote Number to delete",
            required: true,
            min_value: 1,
          },
        ],
      },
    ],
  },
] as const;
