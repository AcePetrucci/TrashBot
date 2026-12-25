import type { Bot, ServerInfo } from "../invocation/Invocation.ts";
import { embedMessage } from "../invocation/Message.ts";
import { errorReply, serverAuthor } from "../invocation/replies.ts";
import type { CustomCommand } from "../persistence/CustomCommands.ts";
import { TEXT_LIMIT } from "./rules.ts";

const IMAGE_PATH = /\.(?:png|jpe?g|gif|webp)$/iu;
const WHITESPACE = /\s/u;
const HIGH_SURROGATE_END = /[\uD800-\uDBFF]$/u;
const CONTENT_LIMIT = 2000;

const singleUrl = (text: string) => {
  if (WHITESPACE.test(text)) {
    return null;
  }

  const url = URL.parse(text);

  if (url === null) {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return null;
  }

  return url;
};

const linkKind = (text: string) => {
  const url = singleUrl(text);

  if (url === null) {
    return null;
  }

  if (IMAGE_PATH.test(url.pathname)) {
    return "image";
  }

  return "link";
};

const cut = (text: string) => {
  if (text.length <= TEXT_LIMIT) {
    return text;
  }

  const head = text.slice(0, TEXT_LIMIT - 1);

  if (HIGH_SURROGATE_END.test(head)) {
    return `${head.slice(0, -1)}…`;
  }

  return `${head}…`;
};

const commandEmbed = (command: CustomCommand, text: string, server: ServerInfo) => {
  const base = {
    author: { name: `Command: !${command.name}`, iconUrl: server.iconUrl ?? undefined },
    timestamp: command.createdAt,
  };

  if (linkKind(text) === "image") {
    return { ...base, imageUrl: text };
  }

  return { ...base, description: cut(text) };
};

export const runReply = (command: CustomCommand, text: string, server: ServerInfo) => {
  if (linkKind(text) === "link" && text.length <= CONTENT_LIMIT) {
    return { content: text };
  }

  return embedMessage(commandEmbed(command, text, server));
};

export const addedReply = (command: CustomCommand, server: ServerInfo) =>
  embedMessage({
    ...commandEmbed(command, command.text, server),
    footer: `Added \`!${command.name}\``,
  });

export const unknownReply = (bot: Bot, name: string) =>
  errorReply(bot, `There is no Custom Command \`!${name}\` in this Server.`);

export const missingValuesReply = (bot: Bot, usage: string) => errorReply(bot, usage);

export const existsReply = (bot: Bot, name: string) =>
  errorReply(
    bot,
    `\`!${name}\` already exists. To change it, delete it with \`!dcommand ${name}\` and add it again.`,
  );

export const addUsageReply = (bot: Bot) =>
  errorReply(
    bot,
    "Use `!addcommand <name> - <text>`. Example: `!addcommand dance - https://example.com/dance.gif`",
  );

export const badNameReply = (bot: Bot) =>
  errorReply(
    bot,
    "A name starts with a letter, has at most 32 characters, and has no spaces and no `!`.",
  );

export const reservedReply = (bot: Bot, name: string) =>
  errorReply(bot, `\`!${name}\` is a TrashBot command. Choose another name.`);

export const tooLongReply = (bot: Bot, length: number) =>
  errorReply(
    bot,
    `A Custom Command can have at most ${TEXT_LIMIT} characters. This one has ${length}.`,
  );

export const deletedReply = (server: ServerInfo, name: string) =>
  embedMessage({ author: serverAuthor(server), description: `Deleted \`!${name}\`.` });

export const deleteUsageReply = (bot: Bot) =>
  errorReply(bot, "Use `!dcommand <name>`. Example: `!dcommand dance`");
