# Dev workflow

Type: grilling
Status: open
Blocked by: —

## Question

How does Ace develop the bot on his PC? Settled: dev uses the same Discord application and the production database ([Choose hosting and database](06-hosting-and-database.md)), Slash commands register on every start ([Choose the Discord layer](07-discord-layer.md)), and schema changes run on a copy first. Before the go-live no production bot runs, so the takeover starts at the go-live ([Migration and cutover](13-migration-and-cutover.md)). Decide:

- the takeover and the hand-back: the one command from Ace's PC that stops production and starts the local bot (`fly machine stop`), and the one that hands back (`fly machine start`). What happens when Ace forgets the hand-back
- whether dev mode needs a guard. v1 answered only the `ME` user and showed everyone else a picture. The rewrite has no such rule yet
- how the schema is created and changed: Effect's SQL migrator on every start, or a separate script. How a change is tried on a copy before it reaches production
- how `pnpm db:dump` fits in, and where the local `.env` keeps its secrets

## Answer
