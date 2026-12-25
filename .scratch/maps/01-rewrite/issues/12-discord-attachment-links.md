# Discord attachment links in Custom Commands

Type: task (AFK)
Status: resolved 2026-12-25
Blocked by: —

## Question

29 live Custom Commands store a Discord attachment URL (`cdn.discordapp.com` or `media.discordapp.net`), and 3 of them carry signed `ex=` parameters ([Atlas snapshot and data profile](04-atlas-snapshot.md)). Discord signs attachment links now, so unsigned links can stop working too. 5 more texts point at Discord's media proxy (`images-ext-*.discordapp.net`).

Find, from the snapshot and with read-only requests (no message posted, no gateway login):

- how many of these links return the file today, and how many have expired or fail, per Server
- whether an expired attachment link still shows as an embed image, that is, whether Discord refreshes it when a bot sends it
- whether the original messages still exist, so that a fresh link can be had, or whether the file is gone for good

Record counts and Server IDs only, never the URLs: `.scratch/maps/` is public. This feeds [Migration and cutover](13-migration-and-cutover.md).

## Answer

**Verdict:** No file is lost. All 32 attachment links (29 live, 3 deleted) return 404 when fetched directly, but Discord's refresh endpoint gives a working link for all 32. The 5 media-proxy links work as stored. So the migration can keep every Custom Command text as it is, and the bot needs a fresh link at send time.

### Method

- Script: `D:/Ace/Work/Personal/Discord/snapshots/atlas-2026-12-25/links.mts` (outside both repos), run with `node --env-file=TrashBot/.env links.mts <snapshotDir>`. It writes `links.json` there; that file holds the URLs and stays private. `links-summary.mts` prints the counts below.
- Requests, all read-only, at 2026-12-25T17:39Z: a plain `GET` of each stored URL without a token; `POST /attachments/refresh-urls` with the bot token; a `GET` of each refreshed URL; `GET /channels/{id}`; `GET /channels/{id}/messages?around=<attachment id>&limit=100`. No message was posted and no gateway session was opened.

### Counts per Server

Attachment links (`cdn.discordapp.com`: 25, `media.discordapp.net`: 7). Each Custom Command text holds at most one link. The 32 links point at 21 distinct files in 8 channels.

| Server ID | Live | Deleted | Direct `GET` works | Refreshed link works | Channel readable | Original message found |
|---|---|---|---|---|---|---|
| 393565828974510092 | 18 | 3 | 0 | 21 | 19 | 19 |
| 1002076170994597929 | 6 | 0 | 0 | 6 | 4 | 4 |
| 727567587956883620 | 3 | 0 | 0 | 3 | 3 | 3 |
| 661100045780779048 | 2 | 0 | 0 | 2 | 2 | 2 |
| **Total** | **29** | **3** | **0** | **32** | **28** | **28** |

- 3 links carry `ex=`; all 3 are past their expiry. The other 29 have no signature. Discord answers both kinds with `404 text/plain`.
- The refreshed links keep the host and the path, add `ex`, `is` and `hm`, and live 24 hours. They return `image/png`, `image/jpeg`, `image/gif` and one `video/quicktime`.
- 7 of the 28 readable links sit in a channel of another Server than the Custom Command: members copied a link from one Server into another. The Servers involved are all in the table above.
- 4 links (2 in 393565828974510092, 2 in 1002076170994597929) are in channels the bot cannot see (`403`, code 50001 Missing Access). The channel exists, but the bot cannot fetch the message. The refresh still works for them: the endpoint does not need channel access.

Media-proxy links (`images-ext-*.discordapp.net`): 5, all live. 1002076170994597929: 2, 393565828974510092: 3. All 5 return 200 as stored. They carry no `ex=`, so they depend on the original external host only.

### Does Discord refresh a link that a bot sends?

Not tested: the test needs a posted message, which this ticket rules out. What is known:

- Discord says links inside its client are refreshed automatically, and that the API returns fresh links when it returns a message ([TechRadar](https://www.techradar.com/pro/security/discord-is-switching-to-temporary-links-to-stop-malware), [Engadget](https://www.engadget.com/discord-is-switching-to-expiring-links-for-files-shared-off-platform-202533531.html); the original Discord post was not found). This covers a link in message content. It does not say whether an embed `image.url` that a bot sets is refreshed.
- So the safe path needs no answer to this question: get a fresh link just before the reply. One test message during the build settles the question, if it still matters then.

### Facts for Migration and cutover

- **The stored text can stay unchanged.** The refresh endpoint accepts an unsigned or expired link and returns a working one. No text has to be rewritten, and a refreshed link would expire in 24 hours anyway.
- **Two ways to get a fresh link:**
  - `POST /attachments/refresh-urls` with `{"attachment_urls": [...]}`: works for all 32 and needs no channel access. It is **undocumented**: it is not in `openapi.json` or `openapi_preview.json` of [discord/discord-api-spec](https://github.com/discord/discord-api-spec) (checked 2026-12-25), and dfx 1.1.2's generated REST client (`dist/DiscordREST/Generated.js`) does not have it. A raw `HttpClient` call is needed, and Discord can change it without notice.
  - `GET` the original message: documented, but works for only 28 of 32, and the bot needs the message ID (not in the data; the `around=` search found it each time).
- **Removed messages:** a file is gone for good when its original message is deleted ([discord.py docs](https://sources.debian.org/data/main/p/python-discord/2.5.2%2Bdfsg-1/discord/message.py); not tested here). Today 0 are gone. A Custom Command can break later for that reason, and no migration step prevents it.
- **`.mov` is not an image:** 1 refreshed file is `video/quicktime`. An embed image does not show it. This matters for the media rule of [Bot Command catalogue](11-bot-command-catalogue.md).
