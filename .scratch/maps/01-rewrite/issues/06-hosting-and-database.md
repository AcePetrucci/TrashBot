# Choose hosting and database

Type: grilling
Status: resolved 2026-12-25
Blocked by: [Hosting options for an always-on bot](02-hosting-options.md), [Database options](03-database-options.md), [Atlas snapshot and data profile](04-atlas-snapshot.md)

## Question

Which host runs the bot, and which database holds the data? The two choices depend on each other: SQLite on a volume ties the database to the host, and a hosted database frees it.

Decide against the map's criteria: cost, deploy on push, a one-step stop and start from Ace's PC, and easy inspection of the database. Also decide how backups happen.

Data size: 542 documents, about 117 KiB ([Atlas snapshot and data profile](04-atlas-snapshot.md)). Every free tier holds it.

## Answer
Grilled with Ace, 2026-12-25. The options and their sources are in [Hosting options for an always-on bot](02-hosting-options.md) and [Database options](03-database-options.md).

### Decision

- **Host: Fly.io, Free plan, region `iad` (Virginia).** A card is on file. One always-on Machine (shared-cpu-1x, 256 MB, about $2.19 of the $5 monthly allowance) with no `[http_service]` and no volume.
  - Stop: `fly machine stop <id> -a <app>`. Start: `fly machine start <id> -a <app>`.
  - A deploy does not start a stopped Machine, so a push during a dev session never starts a second bot. A deploy alone never brings production back.
  - Never `fly scale count 0`: it destroys Machines.
- **Database: Turso (hosted libSQL), region `aws-us-east-1` (Virginia)**, through `@effect/sql-libsql`. Inspect and edit live data in the Turso web dashboard.
- **Backups:**
  - Every week, the bot writes a SQL dump through its own libSQL client and posts it to a private Discord channel that only Ace can read.
  - Before every migration, Ace runs `pnpm db:dump`, which writes to `D:/Ace/Work/Personal/Discord/snapshots/`, outside both repos.
  - Turso's point-in-time restore is not part of the plan (Ace).
- **Dev and the production database:** the local dev bot reads and writes the production database by default. Every schema change runs first on a copy (`turso db create <copy> --from-db <prod>`, or a local file seeded from a dump).

### Why

- **Fly over Railway:** only Fly stops and starts with one CLI command each, and its deploy does not restart a stopped Machine. That matches the dev workflow, where production stops while Ace runs the bot locally with the same Discord application. Railway's "start again" is a dashboard click or an unconfirmed CLI path.
- **Turso over SQLite on the Fly volume:** during a dev session, members talk to Ace's PC. With Turso, the local bot uses the production data, so a Quote added during a dev session is not lost. A SQLite file would put those writes in a local file. Turso also meets "easy to inspect" in one step. A Fly volume needs a started Machine and `fly ssh sftp get`, which gives a copy only, and Fly itself says one volume with snapshots "shouldn't be your primary backup".
- **Virginia for both:** members connect to Discord, not to the bot. The latency that counts is bot ↔ Discord (US backend) and bot ↔ database. Fly closes `gru` (São Paulo) in 2027, so a Brazilian database would put every query across the distance. The local dev bot reaches Virginia in about 120–150 ms per query (estimate, not measured).
- **A Discord channel for the off-site dump:** $0, the bot already holds the credential, and no CLI is needed. Turso's CLI needs WSL on Windows. GitHub Actions artifacts are reachable on a public repo. A task on Ace's PC runs only when the PC is on. Object storage adds a vendor and a credential. The Quotes come from Discord, so this adds no new exposure.
- **Weekly, not daily (Ace):** if Turso fails, up to 7 days of writes can be lost. The bot writes very little, so that is accepted.
- **No ADR (Ace):** this ticket records the reasons.

### Facts checked 2026-12-25

- Fly volume snapshots: daily, automatic, 5-day default retention (1–60), first 10 GB free. https://docs.fly.io/volumes/snapshots
- `fly ssh sftp get` connects to a started Machine. https://docs.fly.io/flyctl/ssh-sftp
- Turso has 12 regions, `aws-sa-east-1` among them (added 2026-10-01). Whether the Free plan can use every region is unverified. https://turso.tech/blog/turso-cloud-new-regions
- Turso Free: the "archived after 10 days of inactivity" text survives only on a CLI doc page; the pricing page and the 2025 blog say no sleeping. An always-on bot never sits idle that long. https://docs.turso.tech/cli/group/unarchive
- Turso Free point-in-time restore is 24 hours; `turso db export` is manual. https://docs.turso.tech/features/point-in-time-recovery

### Consequences for other tickets

- [Data model](08-data-model.md) designs tables in the SQLite dialect. `INSERT … SELECT COALESCE(MAX(quote_number), 0) + 1` is atomic, because libSQL serialises writers.
- The dev-workflow, deploy-pipeline and observability fog on the map now has a host and a database to design against.
