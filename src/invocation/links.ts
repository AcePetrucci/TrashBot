import { textPlacement, type Embed, type Message } from "./Message.ts";

const ATTACHMENT_LINK =
  /https?:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/attachments\/[^\s<>()"'…]+/gu;

const TRAILING = /[.,;:!?*_~|\]]+$/u;

const splitTrailing = (raw: string) => {
  const tail = TRAILING.exec(raw)?.[0] ?? "";

  return { link: raw.slice(0, raw.length - tail.length), tail };
};

const embedTexts = (embed: Embed) => [
  embed.description,
  embed.imageUrl,
  embed.title,
  ...(embed.fields ?? []).map((field) => field.value),
];

export const attachmentLinks = (message: Message) => {
  const texts = [message.content, ...(message.embeds ?? []).flatMap(embedTexts)];
  const links = texts.flatMap((text) =>
    text === undefined ? [] : [...text.matchAll(ATTACHMENT_LINK)],
  );

  return [...new Set(links.map((match) => splitTrailing(match[0]).link))];
};

const replaceLinks = (text: string, fresh: ReadonlyMap<string, string>) =>
  text.replace(ATTACHMENT_LINK, (raw) => {
    const { link, tail } = splitTrailing(raw);

    return `${fresh.get(link) ?? link}${tail}`;
  });

const replaceIn = (text: string | undefined, fresh: ReadonlyMap<string, string>) => {
  if (text === undefined) {
    return undefined;
  }

  return replaceLinks(text, fresh);
};

const freshEmbed = (embed: Embed, fresh: ReadonlyMap<string, string>) => {
  const refreshed = {
    ...embed,
    title: replaceIn(embed.title, fresh),
    description: replaceIn(embed.description, fresh),
    imageUrl: replaceIn(embed.imageUrl, fresh),
    fields: embed.fields?.map((field) => ({ ...field, value: replaceLinks(field.value, fresh) })),
  };

  if (refreshed.title === undefined) {
    return refreshed;
  }

  if (refreshed.description !== undefined) {
    return refreshed;
  }

  const { title, ...rest } = refreshed;

  return { ...rest, ...textPlacement(title) };
};

export const withFreshLinks = (message: Message, fresh: ReadonlyMap<string, string>) => ({
  ...message,
  content: replaceIn(message.content, fresh),
  embeds: message.embeds?.map((embed) => freshEmbed(embed, fresh)),
});
