import type { Option } from "effect";
import type { Member } from "../invocation/Invocation.ts";
import { cutText } from "../invocation/text.ts";
import type { CustomCommand } from "../persistence/CustomCommands.ts";
import type { Quote } from "../persistence/Quotes.ts";

export const REDACTED = "[REDACTED]";

const FIELD_TEXT_LIMIT = 250;

const cut = (text: string) => cutText(text, FIELD_TEXT_LIMIT);

const oneLine = (text: string) => text.replace(/\s*\n\s*/gu, " ");

const personName = (member: Option.Option<Member>) =>
  member._tag === "Some" ? member.value.displayName : REDACTED;

const discordDate = (iso: string) => `<t:${Math.floor(Date.parse(iso) / 1000)}:d>`;

const isoDate = (iso: string) => iso.slice(0, 10);

const fieldValue = (text: string, createdAt: string) =>
  `${cut(oneLine(text))}\n-# ${discordDate(createdAt)}`;

const quoteText = (quote: Quote) => (quote.deletedAt === null ? quote.text : REDACTED);

export const quoteField = (quote: Quote, author: Option.Option<Member>) => ({
  name: `#${quote.number} · ${personName(author)}`,
  value: fieldValue(quoteText(quote), quote.createdAt),
});

export const quoteEntry = (quote: Quote, author: Option.Option<Member>) =>
  `#${quote.number}: ${quoteText(quote)} — ${personName(author)} · ${isoDate(quote.createdAt)}`;

export const commandField = (command: CustomCommand, creator: Option.Option<Member>) => ({
  name: `!${command.name} · ${personName(creator)}`,
  value: fieldValue(command.text, command.createdAt),
});

export const commandEntry = (command: CustomCommand, creator: Option.Option<Member>) =>
  `!${command.name}: ${command.text} — ${personName(creator)} · ${isoDate(command.createdAt)}`;
