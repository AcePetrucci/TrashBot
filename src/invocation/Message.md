# Message

The message and embed shapes every reply is built from, and Discord's embed limits.

- **`textPlacement` puts every embed text the bot sends in the title or the description:**
  Quotes, Custom Commands, the delete replies and `errorReply` (usage, error, empty-list and
  maintenance texts). The title is large and bold, as v1 showed it, so it is the default. A
  description-only first version lost that look (Ace's real-Server check, 2026-12-25).
- **A description is a `###` heading on every line that is not blank,** at any length, because
  a plain description is hard to read (Ace, 2026-12-25). A blank line cannot carry a heading.
  The prefix adds 4 characters a line, so the heading is cut at `DESCRIPTION_LIMIT` again: a
  Custom Command near its 4096 cap, or a 4000-character Quote with many lines, shows cut. The
  caps stay as the member counts them; the longest stored texts have 711 and 128 characters
  (2026-12-25). A code fence would break under the prefix, and Markdown may drop a trailing
  ` #` from a heading line; no stored text has either (2026-12-25).
- **The helper returns a string, and `textPlacement` returns the object literals:** TypeScript
  then gives each branch the other's key as `?: undefined`, so `embed.title` stays valid on
  the union. A helper that returns `{ description }` loses that.
- **A text with a mention goes in the description:** Discord shows `<@…>`, `<@!…>`, `<@&…>` and
  `<#…>` raw in a title (Ace's real-Server check, 2026-12-25). Custom emoji and inline code
  render in a title (same check).
  On 2026-12-25, 1 Custom Command and 6 live Quotes had a mention.
- **A text of 256 characters or more goes in the description:** Discord caps a title at 256.
  v1 put Custom Command text in the title with no check, so long texts failed (B32).
- **`DESCRIPTION_LIMIT` is Discord's 4096.** The attachment link refresh cuts to it again,
  because a fresh link is about 100 characters longer (`links.ts`).
