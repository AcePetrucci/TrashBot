import { Discord } from "dfx";
import { NAME_LIMIT, TEXT_LIMIT } from "../../customCommands/rules.ts";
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
      { type: SUB_COMMAND, name: "list", description: "List all Quotes" },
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
  {
    name: "command",
    description: "Custom Commands of this Server",
    contexts: [GUILD],
    options: [
      {
        type: SUB_COMMAND,
        name: "get",
        description: "Run a Custom Command",
        options: [
          {
            type: STRING,
            name: "name",
            description: "The Custom Command to run",
            required: true,
            max_length: NAME_LIMIT,
          },
          {
            type: STRING,
            name: "args",
            description: "Values for ${…}, separated by commas",
            required: false,
          },
        ],
      },
      { type: SUB_COMMAND, name: "list", description: "List all Custom Commands" },
      {
        type: SUB_COMMAND,
        name: "add",
        description: "Add a Custom Command",
        options: [
          {
            type: STRING,
            name: "name",
            description: "The name, without !",
            required: true,
            max_length: NAME_LIMIT,
          },
          {
            type: STRING,
            name: "text",
            description: "The reply: text, a link, or ${word} placeholders",
            required: true,
            max_length: TEXT_LIMIT,
          },
        ],
      },
      {
        type: SUB_COMMAND,
        name: "delete",
        description: "Delete a Custom Command",
        options: [
          {
            type: STRING,
            name: "name",
            description: "The Custom Command to delete",
            required: true,
            max_length: NAME_LIMIT,
          },
        ],
      },
    ],
  },
  { name: "trash", description: "Show TrashBot help", contexts: [GUILD] },
] as const;
