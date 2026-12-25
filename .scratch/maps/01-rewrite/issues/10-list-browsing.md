# How members browse lists

Type: prototype
Status: resolved 2026-12-25
Blocked by: —

## Question

How does a member see all Quotes, or all Custom Commands, of a Server? v1 writes a `.txt` file and serves it from the bot's own HTTP server. The map rules out a hosted file.

Options to make concrete and compare:

- A paginated embed with ◀ ▶ buttons, about 10 entries a page.
- A file attachment sent in the channel, hosted by Discord.
- Pagination, plus an "Export" button that sends the attachment.

Decide also: is the list public in the channel or ephemeral (Slash only), and how long do the buttons stay live.

## Answer
**Verdict (Ace, 2026-12-25):** a paginated embed with ◀ ▶ and an **Export .txt** button. The list is public, any member turns the pages, and the buttons never expire.

- **Variant: pagination plus Export.** The list message has one embed of 10 entries and three buttons, ◀ ▶ and Export .txt. The footer says `Page <n> of <m> · <count> <Quotes|Custom Commands>`. Each ◀ or ▶ click edits the list message in place (interaction response type 7, `UPDATE_MESSAGE`). The bot fetches members for one page only, at most 10 REST calls, not one for each Author in the Server.
- **Export is ephemeral.** The bot answers an Export click with a new ephemeral message (type 4, flag `EPHEMERAL`) that has the whole list as a `.txt` attachment. Only the member who clicked sees the file. This works for Prefix too, because each button click is an interaction. Discord hosts the file, so the map's rule "lists never use a hosted file" still holds: the bot serves nothing. Nobody else can read the file through a URL that names the Server, as they could in v1.
- **The list is public, for Prefix and Slash.** This is what v1 does, and both Invocations behave the same. The Invocation service has no special case: an ephemeral list would exist on Slash only.
- **Any member turns the pages.** The page is shared: a click changes the page for everyone who sees the message. The `custom_id` carries no user ID.
- **Buttons are stateless and never expire.** The `custom_id` holds the list and the page, for example `list:quotes:next:3`. A restart, a deploy or a dev takeover does not break old messages: the new process reads the page from the `custom_id`. The bot keeps no collector and has no timeout. An in-memory collector was rejected: after every restart, clicks on old messages fail with "This interaction failed". The bot reads the data again on each click, so a page can change when Quotes are added between clicks. That is accepted.
- **10 entries a page, and long lines are cut short.** The page boundaries stay `offset = page × 10`. A Custom Command line in the list is cut short, so that 10 lines fit in the embed description (4096 characters). The longest real line has 711 characters ([Atlas snapshot and data profile](04-atlas-snapshot.md)), so 10 such lines go past the limit. With names up to 84 characters, a text cut of about 250 characters keeps 10 lines under 4096. The full text is one `!name` away, and the Export file has every line uncut. Quotes need no cut: the longest line has 128 characters. Since 2026-12-25 each entry is an embed field, not a description line (Ace: the rows were hard to read). The 250 cut stays. A page stays under Discord's 6000 characters for a whole embed with names of up to 32 characters; only 10 v1 names of 84 characters, each with two refreshed attachment links, could pass it.
- **An empty Server gets a final reply** that says the Server has no Quotes, or no Custom Commands, yet, and has no buttons. This fixes B08.
- **Not settled here:** the exact texts (empty reply, footer, file header, cut marker, the line format with Author and date) and how a soft-deleted Quote and a member who left show in the list. [Bot Command catalogue](11-bot-command-catalogue.md) locks these, with the other replies.

**Prototype:** branch `prototype/list-browsing`, commit `2cc680d`, file `prototypes/list-browsing.prototype.html`. It is a single HTML file with three variants (`?variant=A|B|C`), simulators for a restart, a timeout and a second member, and invented data only. The branch is never merged.
