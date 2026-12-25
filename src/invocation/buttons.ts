import type { BotCommand, ListName } from "./BotCommand.ts";

const CUSTOM_ID = /^list:(quotes|commands):(prev|next|export):(\d{1,6})$/u;

export const listButtons = (list: ListName, page: number, pages: number) => {
  const last = pages - 1;

  return [
    {
      customId: `list:${list}:prev:${Math.max(page - 1, 0)}`,
      label: "◀",
      disabled: page === 0,
    },
    {
      customId: `list:${list}:next:${Math.min(page + 1, last)}`,
      label: "▶",
      disabled: page >= last,
    },
    { customId: `list:${list}:export:0`, label: "Export .txt", disabled: false },
  ];
};

export const fromCustomId = (customId: string) => {
  const match = CUSTOM_ID.exec(customId);

  if (match === null) {
    return null;
  }

  const [, list, action, page] = match;

  if (list !== "quotes" && list !== "commands") {
    return null;
  }

  if (action === "export") {
    return { _tag: "ListExport", list } satisfies BotCommand;
  }

  return { _tag: "List", list, page: Number(page) } satisfies BotCommand;
};
