import { DateTime, Effect } from "effect";
import type { ListName } from "../invocation/BotCommand.ts";
import { expected } from "../invocation/expected.ts";
import { Invocation, type ServerInfo } from "../invocation/Invocation.ts";
import { embedMessage, type EmbedField } from "../invocation/Message.ts";
import { errorReply, serverAuthor } from "../invocation/replies.ts";
import { CustomCommands } from "../persistence/CustomCommands.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { listButtons } from "../invocation/buttons.ts";
import { commandEntry, commandField, quoteEntry, quoteField } from "./entries.ts";

export const PAGE_SIZE = 10;

const MEMBER_CONCURRENCY = 5;

const titles: Record<ListName, string> = { quotes: "Quotes", commands: "Custom Commands" };

const fileNames: Record<ListName, string> = {
  quotes: "quotes.txt",
  commands: "custom-commands.txt",
};

const counted = (list: ListName, count: number) => {
  if (list === "quotes") {
    return `${count} ${count === 1 ? "Quote" : "Quotes"}`;
  }

  return `${count} ${count === 1 ? "Custom Command" : "Custom Commands"}`;
};

const emptyTexts: Record<ListName, string> = {
  quotes: "This Server has no Quotes yet. Add one with `!addquote <words> - @author`.",
  commands: "This Server has no Custom Commands yet. Add one with `!addcommand <name> - <text>`.",
};

const pageReply = (
  list: ListName,
  server: ServerInfo,
  fields: ReadonlyArray<EmbedField>,
  page: number,
  pages: number,
  count: number,
) => ({
  ...embedMessage({
    author: serverAuthor(server),
    title: titles[list],
    fields,
    footer: `Page ${page + 1} of ${pages} · ${counted(list, count)}`,
  }),
  buttons: listButtons(list, page, pages),
});

const sizes = Effect.fnUntraced(function* (list: ListName, serverId: string) {
  if (list === "quotes") {
    const quotes = yield* Quotes;
    const [rows, count] = yield* Effect.all(
      [quotes.rowCount(serverId), quotes.liveCount(serverId)],
      { concurrency: "unbounded" },
    );

    return { rows, count };
  }

  const commands = yield* CustomCommands;
  const rows = yield* commands.count(serverId);

  return { rows, count: rows };
});

const quoteFields = Effect.fnUntraced(function* (serverId: string, page: number) {
  const invocation = yield* Invocation;
  const quotes = yield* Quotes;
  const rows = yield* quotes.page(serverId, page * PAGE_SIZE, PAGE_SIZE);

  return yield* Effect.forEach(
    rows,
    (quote) => Effect.map(invocation.member(quote.authorId), (author) => quoteField(quote, author)),
    { concurrency: "unbounded" },
  );
});

const commandFields = Effect.fnUntraced(function* (serverId: string, page: number) {
  const invocation = yield* Invocation;
  const commands = yield* CustomCommands;
  const rows = yield* commands.page(serverId, page * PAGE_SIZE, PAGE_SIZE);

  return yield* Effect.forEach(
    rows,
    (command) =>
      Effect.map(invocation.member(command.creatorId), (creator) => commandField(command, creator)),
    { concurrency: "unbounded" },
  );
});

const pageFields = (list: ListName, serverId: string, page: number) =>
  list === "quotes" ? quoteFields(serverId, page) : commandFields(serverId, page);

export const showList = Effect.fn("showList")(function* (list: ListName, page: number) {
  const invocation = yield* Invocation;
  const [{ rows, count }, requested, server] = yield* Effect.all(
    [
      sizes(list, invocation.serverId),
      pageFields(list, invocation.serverId, page),
      invocation.server,
    ],
    { concurrency: "unbounded" },
  );

  if (count === 0) {
    return yield* expected(errorReply(invocation.bot, emptyTexts[list]));
  }

  const pages = Math.ceil(rows / PAGE_SIZE);
  const shown = Math.min(page, pages - 1);
  const fields = shown === page ? requested : yield* pageFields(list, invocation.serverId, shown);

  yield* invocation.reply(pageReply(list, server, fields, shown, pages, count));
});

const allEntries = Effect.fnUntraced(function* (list: ListName, serverId: string) {
  const invocation = yield* Invocation;

  if (list === "quotes") {
    const quotes = yield* Quotes;

    return yield* Effect.forEach(
      yield* quotes.all(serverId),
      (quote) =>
        Effect.map(invocation.member(quote.authorId), (author) => quoteEntry(quote, author)),
      { concurrency: MEMBER_CONCURRENCY },
    );
  }

  const commands = yield* CustomCommands;

  return yield* Effect.forEach(
    yield* commands.all(serverId),
    (command) =>
      Effect.map(invocation.member(command.creatorId), (creator) => commandEntry(command, creator)),
    { concurrency: MEMBER_CONCURRENCY },
  );
});

export const exportList = Effect.fn("exportList")(function* (list: ListName) {
  const invocation = yield* Invocation;
  const { count } = yield* sizes(list, invocation.serverId);

  if (count === 0) {
    return yield* expected({ ...errorReply(invocation.bot, emptyTexts[list]), ephemeral: true });
  }

  const [entries, server] = yield* Effect.all(
    [allEntries(list, invocation.serverId), invocation.server],
    { concurrency: "unbounded" },
  );
  const today = DateTime.formatIso(yield* DateTime.now).slice(0, 10);
  const header = `${server.name} — ${titles[list]} — exported ${today}`;

  yield* invocation.reply({
    file: { name: fileNames[list], content: `${[header, ...entries].join("\n\n")}\n` },
    ephemeral: true,
  });
});
