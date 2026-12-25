import { Discord } from "dfx";
import { EMBED_COLOR, type Embed, type Message } from "../Message.ts";

const { ACTION_ROW, BUTTON } = Discord.MessageComponentTypes;
const { SECONDARY } = Discord.ButtonStyleTypes;

export const EPHEMERAL = Discord.MessageFlags.Ephemeral;

const embedPayload = (embed: Embed) => ({
  color: EMBED_COLOR,
  author: embed.author && { name: embed.author.name, icon_url: embed.author.iconUrl },
  title: embed.title,
  description: embed.description,
  image: embed.imageUrl === undefined ? undefined : { url: embed.imageUrl },
  footer: embed.footer === undefined ? undefined : { text: embed.footer },
  timestamp: embed.timestamp,
  fields: embed.fields,
});

export const messagePayload = (message: Message) => ({
  content: message.content,
  embeds: message.embeds?.map(embedPayload) ?? [],
  components:
    message.buttons === undefined
      ? []
      : [
          {
            type: ACTION_ROW,
            components: message.buttons.map(
              (button) =>
                ({
                  type: BUTTON,
                  style: SECONDARY,
                  custom_id: button.customId,
                  label: button.label,
                  disabled: button.disabled,
                }) as const,
            ),
          } as const,
        ],
  allowed_mentions: { parse: [] },
});
