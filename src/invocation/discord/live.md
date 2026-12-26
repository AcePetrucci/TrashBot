# live

The only dfx code. Everything outside `src/invocation/discord/` talks to Discord through
`DiscordApi`, `Servers`, `BotUser` and a per-Invocation `Transport`.

- **Two REST instances.** The pre-flight runs on a REST-only layer, before any gateway exists.
  dfx's `DiscordLive` starts the Sharder when its layer builds, so the gateway phase is a second
  layer with its own REST client.
- **READY comes through dfx's `DispatchHook`.** The hook runs for each dispatch before dfx
  publishes it, so it cannot miss a READY that arrives before a subscriber. It completes the
  `Deferred` that `awaitReady` waits on.
- **Gateway payloads are decoded with Schema** (`mapping.ts`), so the mapping reads only the
  fields it needs, and the table test runs on plain JSON fixtures with synthetic ids.
- **A member who left** is a `getGuildMember` answer of `10007 Unknown Member` or
  `10013 Unknown User`. Any other failure is a `DiscordError`, which makes the Invocation an
  unexpected error.
- **Registration:** a bulk `PUT` on every start counts only commands that do not exist yet
  against Discord's 200 creates a day ("Commands that do not already exist will count toward
  daily application command create limits", docs.discord.com, bulk overwrite section).
- **Attachment links are refreshed at send time** (`refresh.ts`), for replies and list pages, not
  for the maintenance reply or the Export file. The endpoint `POST /attachments/refresh-urls` is
  undocumented and not in dfx, so it is a raw `HttpClient` call with the bot token, answered as
  `{ refreshed_urls: [{ original, refreshed }] }`. A failure or no answer within 2 seconds sends the
  stored link and logs a warning with the error tag only (the URLs are Custom Command text). A
  fresh link is about 100 characters longer, so a lone title that reaches 256 characters moves to
  the description (`withFreshLinks` in `src/invocation/links.ts`); a title beside a description
  is a heading and stays. A description that fresh links make longer than 4096 is cut again with
  `…`. A link directly followed by `…` is treated as cut short (a list entry at 250, a Custom
  Command at 4096): it is left out of the request, so one broken link cannot fail the refresh
  of the others, and it stays as it is. Trailing punctuation after a link (`.`, `,`, `||`,
  `*`, `]`) is not part of the link: it stays out of the request and stays in the text.
- **A file post** (the weekly dump) goes through dfx's `withFiles`: the JSON body becomes the
  multipart `payload_json` and the file `files[0]`. The dump post has no text and no embed.
- **A button click** (`fromComponent`) has no defer, because the answer is the edit itself: a page
  is `UPDATE_MESSAGE` (type 7); Export is a new ephemeral message (type 4) with the file, through
  `withFiles` and `attachments: [{ id: "0", filename }]`; an unexpected error is a new public
  message (type 4) with the ref; the maintenance reply is ephemeral.
