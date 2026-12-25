# replies

How a Custom Command's text becomes a reply. The texts themselves are in the catalogue ticket.

- **One URL whose path ends in `.png`, `.jpg`, `.jpeg`, `.gif` or `.webp`** (any case, the query
  ignored) is the embed image. "One URL" means no whitespace, and `URL.parse` gives an `http:` or
  `https:` URL.
- **One URL that is not a direct image goes out as plain content with no embed,** on a run only:
  Discord previews a link in content (the tenor GIF plays, the YouTube video shows) but never
  inside an embed. The add reply is always an embed.
- **The rule applies to the filled text,** after the placeholders take their values, and a
  filled text over 4096 characters is cut to 4096 with `…`.
- **Attachment links are refreshed in the Invocation service at send time,** not here: the
  stored text never changes.
