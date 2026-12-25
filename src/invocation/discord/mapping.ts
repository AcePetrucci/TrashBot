import { Option, Schema } from "effect";
import type { BotCommand } from "../BotCommand.ts";
import { fromCustomId } from "../buttons.ts";
import { parsePrefix } from "../prefix.ts";

const MessageCreate = Schema.Struct({
  id: Schema.String,
  channel_id: Schema.String,
  guild_id: Schema.optional(Schema.String),
  webhook_id: Schema.optional(Schema.String),
  content: Schema.String,
  author: Schema.Struct({ id: Schema.String, bot: Schema.optional(Schema.Boolean) }),
});

const OptionValue = Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]);

const LeafOption = Schema.Struct({ name: Schema.String, value: OptionValue });

const Subcommand = Schema.Struct({
  name: Schema.String,
  options: Schema.optional(Schema.Array(LeafOption)),
});

const ChatInputInteraction = Schema.Struct({
  id: Schema.String,
  token: Schema.String,
  type: Schema.Literal(2),
  guild_id: Schema.String,
  member: Schema.Struct({ user: Schema.Struct({ id: Schema.String }) }),
  data: Schema.Struct({
    name: Schema.String,
    options: Schema.optional(Schema.Array(Subcommand)),
  }),
});

export interface PrefixInput {
  readonly serverId: string;
  readonly senderId: string;
  readonly channelId: string;
  readonly messageId: string;
  readonly command: BotCommand;
}

export interface SlashInput {
  readonly serverId: string;
  readonly senderId: string;
  readonly interactionId: string;
  readonly token: string;
  readonly command: BotCommand;
}

export const fromMessage = (payload: unknown) => {
  const decoded = Schema.decodeUnknownOption(MessageCreate)(payload);

  if (Option.isNone(decoded)) {
    return null;
  }

  const message = decoded.value;

  if (message.author.bot === true) {
    return null;
  }

  if (message.webhook_id !== undefined) {
    return null;
  }

  if (message.guild_id === undefined) {
    return null;
  }

  const command = parsePrefix(message.content);

  if (command === null) {
    return null;
  }

  return {
    serverId: message.guild_id,
    senderId: message.author.id,
    channelId: message.channel_id,
    messageId: message.id,
    command,
  } satisfies PrefixInput;
};

type Values = Readonly<Record<string, string | number | boolean>>;

const quoteCommand = (subcommand: string, values: Values) => {
  if (subcommand === "random") {
    return { _tag: "QuoteRandom" } satisfies BotCommand;
  }

  if (subcommand === "list") {
    return { _tag: "List", list: "quotes", page: 0 } satisfies BotCommand;
  }

  if (subcommand === "search-by-index" && typeof values["number"] === "number") {
    return { _tag: "QuoteByNumber", number: values["number"] } satisfies BotCommand;
  }

  if (subcommand === "search-by-text" && typeof values["text"] === "string") {
    return { _tag: "QuoteSearch", words: values["text"] } satisfies BotCommand;
  }

  if (
    subcommand === "add" &&
    typeof values["text"] === "string" &&
    typeof values["author"] === "string"
  ) {
    return {
      _tag: "QuoteAdd",
      words: values["text"].trim(),
      authorId: values["author"],
    } satisfies BotCommand;
  }

  if (subcommand === "delete" && typeof values["number"] === "number") {
    return { _tag: "QuoteDelete", number: values["number"] } satisfies BotCommand;
  }

  if (subcommand === "ratio") {
    return {
      _tag: "QuoteRatio",
      memberId: typeof values["author"] === "string" ? values["author"] : null,
    } satisfies BotCommand;
  }

  return null;
};

const text = (values: Values, name: string) => {
  const value = values[name];

  if (typeof value !== "string") {
    return null;
  }

  return value.trim();
};

const customCommand = (subcommand: string, values: Values) => {
  if (subcommand === "list") {
    return { _tag: "List", list: "commands", page: 0 } satisfies BotCommand;
  }

  const name = text(values, "name");

  if (name === null) {
    return null;
  }

  if (subcommand === "get") {
    return {
      _tag: "CommandRun",
      name,
      values: text(values, "args") ?? "",
      silentIfMissing: false,
    } satisfies BotCommand;
  }

  if (subcommand === "add") {
    return { _tag: "CommandAdd", name, text: text(values, "text") ?? "" } satisfies BotCommand;
  }

  if (subcommand === "delete") {
    return { _tag: "CommandDelete", name } satisfies BotCommand;
  }

  return null;
};

const slashCommand = (name: string, subcommand: string, values: Values) => {
  if (name === "quote") {
    return quoteCommand(subcommand, values);
  }

  if (name === "command") {
    return customCommand(subcommand, values);
  }

  if (name === "trash") {
    return { _tag: "Help" } satisfies BotCommand;
  }

  return null;
};

const ComponentInteraction = Schema.Struct({
  id: Schema.String,
  token: Schema.String,
  type: Schema.Literal(3),
  guild_id: Schema.String,
  member: Schema.Struct({ user: Schema.Struct({ id: Schema.String }) }),
  data: Schema.Struct({ custom_id: Schema.String }),
});

export const fromComponent = (payload: unknown) => {
  const decoded = Schema.decodeUnknownOption(ComponentInteraction)(payload);

  if (Option.isNone(decoded)) {
    return null;
  }

  const interaction = decoded.value;
  const command = fromCustomId(interaction.data.custom_id);

  if (command === null) {
    return null;
  }

  return {
    serverId: interaction.guild_id,
    senderId: interaction.member.user.id,
    interactionId: interaction.id,
    token: interaction.token,
    command,
  } satisfies SlashInput;
};

export const fromInteraction = (payload: unknown) => {
  const decoded = Schema.decodeUnknownOption(ChatInputInteraction)(payload);

  if (Option.isNone(decoded)) {
    return null;
  }

  const interaction = decoded.value;
  const subcommand = interaction.data.options?.[0];
  const values = Object.fromEntries(
    (subcommand?.options ?? []).map((option) => [option.name, option.value]),
  );
  const command = slashCommand(interaction.data.name, subcommand?.name ?? "", values);

  if (command === null) {
    return null;
  }

  return {
    serverId: interaction.guild_id,
    senderId: interaction.member.user.id,
    interactionId: interaction.id,
    token: interaction.token,
    command,
  } satisfies SlashInput;
};
