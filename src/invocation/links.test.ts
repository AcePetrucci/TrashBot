import { assert, describe, it } from "@effect/vitest";
import { attachmentLinks, withFreshLinks } from "./links.ts";
import { CUT_MARK } from "./text.ts";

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

  it("moves a title that a fresh link makes 256 characters or longer to the description", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a&is=b&hm=${"c".repeat(64)}`]]);
    const title = `${"y".repeat(200)} ${cdn}`;
    const embed = withFreshLinks({ embeds: [{ title }] }, fresh).embeds?.[0];

    assert.isBelow(title.length, 256);
    assert.isUndefined(embed?.title);
    assert.strictEqual(embed?.description, `### ${"y".repeat(200)} ${fresh.get(cdn)}`);
  });

  it("leaves out a link that a cut ended, and keeps it as it is", () => {
    const cut = cdn.slice(0, -4);
    const fresh = new Map([[cdn, `${cdn}?ex=a`]]);
    const message = { embeds: [{ description: `${cdn} and ${cut}${CUT_MARK}` }] };

    assert.deepStrictEqual(attachmentLinks(message), [cdn]);
    assert.strictEqual(
      withFreshLinks(message, fresh).embeds?.[0]?.description,
      `${cdn}?ex=a and ${cut}${CUT_MARK}`,
    );
  });

  it("cuts a description that fresh links make longer than 4096 characters", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a&is=b&hm=${"c".repeat(64)}`]]);
    const description = `${cdn} ${"y".repeat(4096 - cdn.length - 1)}`;
    const embed = withFreshLinks({ embeds: [{ description }] }, fresh).embeds?.[0];

    assert.strictEqual(description.length, 4096);
    assert.strictEqual(embed?.description?.length, 4096);
    assert.isTrue(embed?.description?.startsWith(`${fresh.get(cdn)} y`));
    assert.isTrue(embed?.description?.endsWith("y…"));
  });

  it("refreshes a link inside a heading description and keeps the heading", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a`]]);
    const embed = withFreshLinks({ embeds: [{ description: `### see ${cdn}` }] }, fresh)
      .embeds?.[0];

    assert.strictEqual(embed?.description, `### see ${cdn}?ex=a`);
  });

  it("finds and replaces links in field values, not in field names", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a`]]);
    const message = { embeds: [{ fields: [{ name: "!dance · Ann", value: `see ${cdn}` }] }] };

    assert.deepStrictEqual(attachmentLinks(message), [cdn]);
    assert.deepStrictEqual(withFreshLinks(message, fresh).embeds?.[0]?.fields, [
      { name: "!dance · Ann", value: `see ${cdn}?ex=a` },
    ]);
  });

  it("keeps a lone title that stays under 256 characters as the title", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a`]]);
    const embed = withFreshLinks({ embeds: [{ title: `look ${cdn}` }] }, fresh).embeds?.[0];

    assert.strictEqual(embed?.title, `look ${cdn}?ex=a`);
    assert.isUndefined(embed?.description);
  });

  it("keeps a title beside a description as the title", () => {
    const fresh = new Map([[cdn, `${cdn}?ex=a&is=b&hm=${"c".repeat(64)}`]]);
    const title = `${"y".repeat(200)} ${cdn}`;
    const embed = withFreshLinks({ embeds: [{ title, description: "text" }] }, fresh).embeds?.[0];

    assert.strictEqual(embed?.title, `${"y".repeat(200)} ${fresh.get(cdn)}`);
    assert.strictEqual(embed?.description, "text");
  });
});
