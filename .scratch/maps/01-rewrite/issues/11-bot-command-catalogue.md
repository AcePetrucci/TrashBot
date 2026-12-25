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
- what happens when a member adds a Custom Command name that already exists in the Server: refuse or overwrite (moved here from [Who may do what](09-permissions.md)). [Data model](08-data-model.md) allows one Custom Command per name per Server, matched without case, so "add a second row" is gone. An overwrite hard-deletes the old row.
- where Custom Command text goes in the reply: v1 puts it in the embed title (256 characters), so 10 live Custom Commands fail today ([Atlas snapshot and data profile](04-atlas-snapshot.md))
- whether a reply shows the Server name, as v1 did, and whether the bot ignores messages from other bots (moved here from [Choose the Discord layer](07-discord-layer.md), which settled where the Server name comes from)

## Answer
