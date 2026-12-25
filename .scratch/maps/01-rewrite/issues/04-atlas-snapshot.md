# Atlas snapshot and data profile

Type: task (AFK)
Status: open
Blocked by: —

## Question

Take a read-only snapshot of the Atlas database `test` (collections `quotes`, `commands`, `serverconfigs`). Then profile the data, so the data model and the migration are designed against the real shape, not the schema files.

Do:

1. Export all three collections to JSON **outside any public path**: not under `.scratch/maps/`. Use a folder in `.git/info/exclude`, or one outside the repo. The export is also the backup before any migration work.
2. Report, per Server: Quote count, deleted-Quote count, Custom Command count, deleted-Custom-Command count.
3. Report anomalies:
   - duplicate or missing Quote Numbers per Server
   - `authorID` equal to `"null"` or empty
   - missing or extra fields, and type mismatches against the v1 schemas
   - Custom Commands with `${…}` parameters
   - Custom Command names that collide with Bot Command names
   - Servers the bot is no longer a member of
   - text longer than Discord's embed limits
4. Record where the export lives and how to reproduce it. Put the counts and anomalies in the Answer, and no Quote text.

Connection: `DB_URI` in `../TrashBotAPI/.env`. On this PC, Node needs the DNS workaround for `mongodb+srv` (it reads `127.0.0.1` as the DNS server): call `dns.setServers(['192.168.15.1'])` first.

This gates the hosting and database ticket and the data model ticket.

## Answer
