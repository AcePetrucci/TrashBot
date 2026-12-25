import type { Option } from "effect";
import type { Member } from "../invocation/Invocation.ts";
import { cutText } from "../invocation/text.ts";
import type { CustomCommand } from "../persistence/CustomCommands.ts";
import type { Quote } from "../persistence/Quotes.ts";

export const REDACTED = "[REDACTED]";

const LINE_TEXT_LIMIT = 250;

const cut = (text: string) => cutText(text, LINE_TEXT_LIMIT);

const oneLine = (text: string) => text.replace(/\s*\n\s*/gu, " ");

const personName = (member: Option.Option<Member>) =>
  member._tag === "Some" ? member.value.displayName : REDACTED;

const discordDate = (iso: string) => `<t:${Math.floor(Date.parse(iso) / 1000)}:d>`;

const isoDate = (iso: string) => iso.slice(0, 10);

const quoteText = (quote: Quote) => (quote.deletedAt === null ? quote.text : REDACTED);

export const quoteLine = (quote: Quote, author: Option.Option<Member>) =>
  `#${quote.number}: ${cut(oneLine(quoteText(quote)))} — ${personName(author)} · ${discordDate(quote.createdAt)}`;

export const quoteEntry = (quote: Quote, author: Option.Option<Member>) =>
  `#${quote.number}: ${quoteText(quote)} — ${personName(author)} · ${isoDate(quote.createdAt)}`;

export const commandLine = (command: CustomCommand, creator: Option.Option<Member>) =>
  `!${command.name}: ${cut(oneLine(command.text))} — ${personName(creator)} · ${discordDate(command.createdAt)}`;

export const commandEntry = (command: CustomCommand, creator: Option.Option<Member>) =>
  `!${command.name}: ${command.text} — ${personName(creator)} · ${isoDate(command.createdAt)}`;
