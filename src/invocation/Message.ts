export const EMBED_COLOR = 0xec407a;

export interface EmbedAuthor {
  readonly name: string;
  readonly iconUrl?: string | undefined;
}

export interface EmbedField {
  readonly name: string;
  readonly value: string;
}

export interface Embed {
  readonly author?: EmbedAuthor | undefined;
  readonly title?: string | undefined;
  readonly description?: string | undefined;
  readonly imageUrl?: string | undefined;
  readonly footer?: string | undefined;
  readonly timestamp?: string | undefined;
  readonly fields?: ReadonlyArray<EmbedField> | undefined;
}

export interface Button {
  readonly customId: string;
  readonly label: string;
  readonly disabled: boolean;
}

export interface Attachment {
  readonly name: string;
  readonly content: string;
}

export interface Message {
  readonly content?: string | undefined;
  readonly embeds?: ReadonlyArray<Embed> | undefined;
  readonly buttons?: ReadonlyArray<Button> | undefined;
  readonly file?: Attachment | undefined;
  readonly ephemeral?: boolean | undefined;
}

export const embedMessage = (embed: Embed): Message => ({ embeds: [embed] });

const TITLE_LIMIT = 256;
export const DESCRIPTION_LIMIT = 4096;

const MENTION = /<@[!&]?\d+>|<#\d+>/u;

export const textPlacement = (text: string) => {
  if (MENTION.test(text)) {
    return { description: text };
  }

  if (text.length >= TITLE_LIMIT) {
    return { description: text };
  }

  return { title: text };
};
