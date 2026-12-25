import type { Bot, ServerInfo } from "./Invocation.ts";
import { embedMessage } from "./Message.ts";

export const errorReply = (bot: Bot, text: string) =>
  embedMessage({ author: { name: bot.name, iconUrl: bot.avatarUrl }, description: text });

export const unexpectedReply = (bot: Bot, ref: string) =>
  errorReply(bot, `Something went wrong. Try again later. (ref ${ref})`);

export const maintenanceReply = (bot: Bot) => errorReply(bot, "TrashBot is in maintenance.");

export const serverAuthor = (server: ServerInfo) => ({
  name: server.name,
  iconUrl: server.iconUrl ?? undefined,
});
