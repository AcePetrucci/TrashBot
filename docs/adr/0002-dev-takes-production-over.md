# The dev bot takes production over

The bot on Ace's PC uses the same Discord application as the bot on Fly; Ace set that as a requirement. One Discord application means one bot at a time, so `pnpm dev` stops the production Machine, runs the local bot, and starts the Machine again on exit. Members talk to Ace's PC while it runs, so the local bot also uses the production database: a Quote a member adds during a dev session is kept.

## Considered options

- **A separate dev database:** every member's write during a dev session would be lost.
- **SQLite on a Fly volume:** the local bot could not reach it, so a dev session would write to a local file.

## Consequences

- **The bot never migrates.** A migrator on start would apply an untried migration to production through `pnpm dev`. Only `pnpm db:migrate --target <prod|copy>` migrates, and on production it dumps first.
- **The bot refuses to start when the database's latest migration id differs from its code's.** Effect's migrator is silent when the database is ahead, so this check is the only guard against old code on a new schema.
- **Every schema change runs on a local copy first** (`pnpm db:copy`). On a copy, the bot answers only the owner, because a copy throws away members' writes.
- **A crash, a closed terminal or a reboot during a dev session leaves production down** until `pnpm prod:start`. That is accepted.
