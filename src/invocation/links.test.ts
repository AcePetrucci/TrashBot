import { assert, describe, it } from "@effect/vitest";
import { attachmentLinks, withFreshLinks } from "./links.ts";

const cdn = "https://cdn.discordapp.com/attachments/1/2/dance.gif";
const media = "https://media.discordapp.net/attachments/3/4/clip.mov?ex=1&is=2&hm=3";
const proxy = "https://images-ext-1.discordapp.net/external/abc/https/example.com/x.png";

describe("attachment links", () => {
  it("finds Discord attachment links in content and embeds, once each", () => {
    const message = {
      content: `look ${cdn} and ${proxy}`,
      embeds: [{ description: `<${media}> ${cdn}` }, { imageUrl: cdn }],
    };

    assert.deepStrictEqual(attachmentLinks(message), [cdn, media]);
  });

  it("leaves trailing punctuation out of a link and keeps it in the text", () => {
    const message = { content: `see ${cdn}. and ||${cdn}||` };
    const fresh = new Map([[cdn, `${cdn}?ex=a`]]);

    assert.deepStrictEqual(attachmentLinks(message), [cdn]);
    assert.strictEqual(
      withFreshLinks(message, fresh).content,
      `see ${cdn}?ex=a. and ||${cdn}?ex=a||`,
    );
  });

  it("finds none in a message without them", () => {
    assert.deepStrictEqual(attachmentLinks({ content: proxy, embeds: [{ title: "x" }] }), []);
  });

  it("replaces each link with its fresh link and keeps the others", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a&is=b&hm=c`]]);
    const message = withFreshLinks(
      { content: `${cdn} ${media}`, embeds: [{ imageUrl: cdn, description: "text" }] },
      fresh,
    );

    assert.strictEqual(message.content, `${cdn}?ex=a&is=b&hm=c ${media}`);
    assert.strictEqual(message.embeds?.[0]?.imageUrl, `${cdn}?ex=a&is=b&hm=c`);
    assert.strictEqual(message.embeds?.[0]?.description, "text");
  });
});
