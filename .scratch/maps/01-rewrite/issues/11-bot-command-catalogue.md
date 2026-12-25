# Bot Command catalogue

Type: grilling
Status: open
Blocked by: [v1 behaviour inventory](05-v1-behaviour-inventory.md), [Who may do what](09-permissions.md)

## Question

What is the exact list of Bot Commands in the rewrite, for each Invocation? Lock:

- the names and aliases per Invocation (Prefix `!…`, Slash `/… …`)
- argument parsing, for example a number against free text after `!quote`
- the replies and error texts
- which v1 quirks stay and which go, including the `${…}` parameters of Custom Commands and media detection
- what help shows, and under which trigger
- ~~what happens when a member adds a Custom Command name that already exists in the Server~~ **Settled (Ace, 2026-12-25): refuse.** The reply says that the Custom Command already exists. The match ignores case, as [Data model](08-data-model.md) rules, so `!addcommand Dance` is refused when `dance` exists. Two adds at the same time get the same reply: the unique index rejects the second one. To change a text, a member deletes the Custom Command and adds it again. This ticket still locks the exact reply text and whether it names the existing Custom Command's Creator.
- where Custom Command text goes in the reply: v1 puts it in the embed title (256 characters), so 10 live Custom Commands fail today ([Atlas snapshot and data profile](04-atlas-snapshot.md))
- the list texts that [How members browse lists](10-list-browsing.md) left open: the empty reply, the footer, the Export file header, the cut marker and its length, the line format, and how a soft-deleted Quote and a member who left show in the list
- whether a reply shows the Server name, as v1 did, and whether the bot ignores messages from other bots (moved here from [Choose the Discord layer](07-discord-layer.md), which settled where the Server name comes from)

## Answer
