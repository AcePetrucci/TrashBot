# Message

The message and embed shapes every reply is built from, and Discord's embed limits.

- **`textPlacement` puts a reply's text in the embed title or the description.** Quotes and
  Custom Commands use it. The title is large and bold, as v1 showed it, so it is the default.
  A description-only first version lost that look (Ace's real-Server check, 2026-12-25).
- **A text with a mention goes in the description:** Discord shows `<@…>`, `<@!…>`, `<@&…>` and
  `<#…>` raw in a title (Ace's real-Server check, 2026-12-25). Custom emoji render in a title.
  On 2026-12-25, 1 Custom Command and 6 live Quotes had a mention.
- **A text of 256 characters or more goes in the description:** Discord caps a title at 256.
  v1 put Custom Command text in the title with no check, so long texts failed (B32).
- **`DESCRIPTION_LIMIT` is Discord's 4096.** The attachment link refresh cuts to it again,
  because a fresh link is about 100 characters longer (`links.ts`).
