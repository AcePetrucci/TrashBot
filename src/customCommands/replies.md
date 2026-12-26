# replies

How a Custom Command's text becomes a reply. The texts themselves are in the catalogue ticket.

- **One URL whose path ends in `.png`, `.jpg`, `.jpeg`, `.gif` or `.webp`** (any case, the query
  ignored) is the embed image. "One URL" means no whitespace, and `URL.parse` gives an `http:` or
  `https:` URL.
- **One URL that is not a direct image goes out as plain content with no embed,** on a run only:
  Discord previews a link in content (the tenor GIF plays, the YouTube video shows) but never
  inside an embed. The add reply is always an embed. A one-link text over 2000 characters
  goes out as an embed too: Discord refuses message content over 2000.
- **Other text is the embed title when it is shorter than 256 characters and has no mention,
  else the description as a `###` heading** (`textPlacement`; why:
  `src/invocation/Message.md`). Placeholder values are often mentions, so the rule applies to
  the filled text.
- **The rule applies to the filled text,** after the placeholders take their values, and a
  filled text over 4096 characters is cut to 4096 with `…`. The heading prefix can cut a text
  near 4096 a little more at display (`src/invocation/Message.md`).
- **Attachment links are refreshed in the Invocation service at send time,** not here: the
  stored text never changes. A fresh link adds about 100 characters, so a title that reaches 256
  characters after the refresh moves to the description there (`withFreshLinks`).
