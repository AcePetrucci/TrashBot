# Choose hosting and database

Type: grilling
Status: open
Blocked by: [Hosting options for an always-on bot](02-hosting-options.md), [Database options](03-database-options.md), [Atlas snapshot and data profile](04-atlas-snapshot.md)

## Question

Which host runs the bot, and which database holds the data? The two choices depend on each other: SQLite on a volume ties the database to the host, and a hosted database frees it.

Decide against the map's criteria: cost, deploy on push, a one-step stop and start from Ace's PC, and easy inspection of the database. Also decide how backups happen.

Data size: 542 documents, about 117 KiB ([Atlas snapshot and data profile](04-atlas-snapshot.md)). Every free tier holds it.

## Answer
