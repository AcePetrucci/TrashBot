# Database options

Type: research
Status: resolved
Blocked by: —

## Question

The data is small: a few thousand Quotes and Custom Commands across six Servers, with almost no writes. It moves from MongoDB Atlas to a new database. The bot talks to the database directly through an Effect v4 service.

Find the options that meet the map's criteria:

- $0 per month preferred, up to about $5 allowed.
- **Easy to inspect from Ace's PC:** a GUI or CLI that opens the production data in one step. Name the tool.
- Backups: automatic, or a one-command dump.
- An Effect v4 SQL client exists for it (`@effect/sql-*` or equivalent), or say what the gap costs.
- Relational with unique constraints, so the Quote Number per Server can be allocated without races.

Candidates to check at least:

- SQLite as a file on the host's volume (with Litestream or similar for backups)
- Turso / libSQL
- Cloudflare D1, accessed from outside Workers
- Neon Postgres
- Supabase Postgres
- MongoDB Atlas free tier, kept as the baseline

For each: limits of the free tier, cold starts or pauses after inactivity, and lock-in.

Primary sources only: the providers' pricing and docs pages, and Effect's SQL package docs. Date every price.

This gates the hosting and database ticket.

## Answer

Researched 2026-12-25. All prices and package versions are as of that date.

### Verdict

- **Turso (hosted libSQL)** meets every criterion with no host constraint. Free plan: 5 GB, no cold starts. Official Effect v4 client: `@effect/sql-libsql`. Inspection is the web dashboard (Outerbase Studio). The host only needs outbound HTTPS. Risk: Supabase is acquiring Turso (announced 2026-10-02).
- **SQLite file on the host + Litestream** costs $0 and has the most mature client (`@effect/sql-sqlite-node`, on built-in `node:sqlite`). It puts two demands on hosting: a **persistent volume**, and a place to run Litestream next to the bot. To inspect, restore a copy to the PC in one command. Live edits need a shell on the host.
- **Neon Postgres** meets the criteria with no host constraint. Official client: `@effect/sql-pg`. The compute sleeps after 5 minutes without queries and wakes in a few hundred ms. The free budget gives about 400 awake hours a month, so the bot must not query on every message (cache in memory).
- **Not recommended:** Cloudflare D1 has no Effect client outside Workers. Supabase Free pauses after 7 days of inactivity and has no backups. Atlas is not relational and has no backups on Free.

### Comparison

| Option | Monthly cost | Free-tier limits | Pauses / cold starts | Inspect from Windows PC | Backups | Effect v4 client | Lock-in |
|---|---|---|---|---|---|---|---|
| SQLite file + Litestream | $0 (the host volume is the hosting ticket's cost; object storage free tiers cover it) | Host disk only | None | `litestream restore -o prod.db <replica-url>`, then DB Browser for SQLite or the `sqlite3` CLI. Native Windows build of Litestream | Continuous to S3-compatible storage (Litestream). `SqliteClient.backup()` in code | `@effect/sql-sqlite-node` 4.2.2 (official) | None. Plain SQLite file |
| Turso / libSQL | $0. Developer plan $5.99 monthly or $4.99 yearly | 100 DBs, 5 GB, 500M rows read, 10M rows written per month | No cold starts since 2025-03-31. Docs still mention archiving after 10 days idle (conflict, see notes) | Web dashboard: Edit Data > Outerbase Studio. The `turso` CLI needs WSL on Windows | 1-day point-in-time restore. `turso db shell <db> .dump > dump.sql` | `@effect/sql-libsql` 4.2.2 (official) | Low. SQLite dialect, `.dump` gives portable SQL |
| Cloudflare D1 (from Node) | $0. Workers Paid $5 minimum | 5M rows read/day, 100k rows written/day, 5 GB, 10 DBs | None stated | `npx wrangler d1 execute <db> --remote --command "…"`, or the dashboard | Time Travel, 7 days (Free), always on. `wrangler d1 export --remote` | `@effect/sql-d1` needs a Workers binding. **No client for the REST API** | Medium. Cloudflare-only API, no interactive transactions |
| Neon Postgres | $0. Launch: pay per use, $0.106/CU-hour | 1 GB per project, 100 CU-hours per project, 5 GB egress | Sleeps after 5 min without queries, cannot disable on Free. Wakes in a few hundred ms | Neon console Tables page, or any Postgres GUI (DBeaver, pgAdmin) with the connection string | 6-hour history window. `pg_dump` | `@effect/sql-pg` 4.2.2 (official) | None. Standard Postgres |
| Supabase Postgres | $0. Pro from $25 | 500 MB, 2 active projects, 5 GB egress | **Pauses after 7 days of inactivity** | Dashboard Table Editor, or any Postgres GUI | **None on Free.** `supabase db dump` (runs `pg_dump` in a container, so Docker) or `pg_dump` | `@effect/sql-pg` 4.2.2 (official) | None. Standard Postgres |
| MongoDB Atlas Free (baseline) | $0. Flex $0.01/h, up to $30 | 512 MB, 500 connections, 100 ops/s | Pauses after 30 days with zero connections | MongoDB Compass | **Not available** (private preview only). `mongodump` | Community `effect-mongodb` 0.10.1 (peer `effect ^4.0.5`). No official package | Medium. Document model |

### Effect v4 SQL packages (all options)

- Effect v4 is the `latest` tag on npm: `effect` 4.2.2, published 2026-12-23. The SQL core moved into `effect` itself: drivers import `effect/sql/SqlClient`, `effect/sql/Migrator` and so on. The old `@effect/sql` package stays on 0.52.x for Effect 3. `@effect/sql-drizzle` also stays on Effect 3 (0.51.x).
- The drivers live in `Effect-TS/effect`, `packages/sql/`: clickhouse, d1, libsql, mssql, mysql2, pg, pglite, sqlite-bun, sqlite-do, sqlite-node, sqlite-react-native, sqlite-wasm. Every driver is 4.2.2, with peer `effect ^4.2.2`.
- Each driver module is tagged `@stability unstable` in its source. Expect API changes in minor releases.
- `@effect/sql-sqlite-node` uses built-in `node:sqlite`, not `better-sqlite3`. It runs on one connection, turns on WAL, and uses `BEGIN IMMEDIATE` for transactions. It also has `backup(destination)`. `node:sqlite` is "Stability 1.2 – Release candidate" since Node v25.7.0. It needs no flag since v22.13.0.
- `@effect/sql-pg` has its own wire protocol and TLS, with no `pg` dependency. It ships a migrator.
- `@effect/sql-libsql` wraps `@libsql/client ^0.18.0`. It accepts `url`, `authToken` and `syncUrl` (embedded replica), and supports transactions.
- `@effect/sql-d1` takes `db: D1Database`, which is a Workers binding. The bot is a Node process, so it would have to call the D1 REST API (`POST /accounts/{id}/d1/database/{id}/query`) through a hand-written `SqlClient`. The cost of that gap: you write and maintain a driver, the global Cloudflare API limit applies (1,200 requests per 5 minutes per user), and interactive transactions are not possible.

Sources: npm registry (`registry.npmjs.org/<pkg>`, read 2026-12-25); package source in the 4.2.2 tarballs; https://github.com/Effect-TS/effect/tree/main/packages/sql; https://nodejs.org/api/sqlite.html.

### Quote Number allocation

Every SQL option supports `UNIQUE (server_id, quote_number)`. SQLite and libSQL serialise writers. `INSERT … SELECT COALESCE(MAX(quote_number), 0) + 1 …` is one atomic statement. D1 has no `BEGIN`, but this single statement and atomic `batch()` are enough. On Postgres the same insert can race under concurrency, so it needs the unique constraint plus a retry, or a per-Server counter row. Atlas can do the same with a compound unique index or a `$inc` counter document, but it is not relational.

### Notes per option

**SQLite + Litestream.** Litestream v0.5.21, released 2026-12-15, has Windows x86_64 and arm64 builds. It runs as a separate process. Targets: S3, S3-compatible (B2, Tigris, DigitalOcean, and others), GCS, Azure, SFTP, WebDAV, NATS, local file. Cloudflare R2 is not on the list. R2 is S3-compatible, so it probably works (**unverified**). Free object-storage quotas were not checked (**unverified**). Hosting implication: the host must give a persistent disk, and must run two processes or a wrapper. An ephemeral filesystem loses the data on every deploy unless Litestream restores at boot. Sources: https://litestream.io/, https://litestream.io/reference/replicate/, GitHub releases API for benbjohnson/litestream.

**Turso.** Sources: https://turso.tech/pricing and https://turso.tech/pricing.md, read 2026-12-25. The 2025-03-19 blog post says free databases "stay responsive at all times". The CLI page https://docs.turso.tech/cli/group/unarchive still says "Databases get archived after 10 days of inactivity for users on a free plan." **The conflict is unresolved.** A bot in daily use is unlikely to sit idle for 10 days. The CLI needs WSL on Windows (https://docs.turso.tech/cli/installation). The dashboard and third-party GUIs avoid WSL. Outerbase Studio in the dashboard: https://turso.tech/blog/outerbase-studio-added-to-turso-cloud (the current UI label is **unverified** against the docs). Acquisition: https://supabase.com/blog/supabase-is-acquiring-turso, 2026-10-02: "For existing users, nothing changes." It says nothing about the free plan.

**Cloudflare D1.** Pricing: https://developers.cloudflare.com/d1/platform/pricing/, modified 2026-10-30. When the daily limits run out on Free, queries are blocked until the reset. Time Travel: https://developers.cloudflare.com/d1/reference/time-travel/, modified 2026-12-08. Export: https://developers.cloudflare.com/d1/best-practices/import-export-data/, where a running export blocks other requests. REST API: https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/. API limit: https://developers.cloudflare.com/fundamentals/api/reference/limits/, modified 2026-08-25. Workers Paid is $5/month minimum: https://developers.cloudflare.com/workers/platform/pricing/, modified 2026-12-21. D1 is a good fit only if the bot itself runs on Workers. The always-on gateway rules that out.

**Neon.** Pricing: https://neon.com/pricing, read 2026-12-25. A compute goes idle only when there are "no active queries for 5 minutes". Open idle connections do not keep it awake. An idle-in-transaction connection does. Source: https://neon.com/docs/introduction/compute-lifecycle. 100 CU-hours is about 400 hours at 0.25 CU (Neon FAQ, https://neon.com/faqs/free-plan-limits-and-quotas). A month has about 730 hours. If the budget runs out, compute is suspended until the next month and the data stays. Wake-up is "a few hundred milliseconds" (https://neon.com/docs/introduction/scale-to-zero, updated 2026-12-19). The bot must limit its query rate, for example by caching Custom Commands in memory.

**Supabase.** Pricing: https://supabase.com/pricing, read 2026-12-25. Backups: https://supabase.com/docs/guides/platform/backups. Free projects get no daily backups, and Supabase tells them to export with `supabase db dump`. The direct connection is IPv6-only. The shared pooler (session mode, port 5432) is IPv4. Source: https://supabase.com/docs/guides/database/connecting-to-postgres. This matters if the host has no IPv6. The docs do not define what "inactivity" means for the pause (**unverified** whether steady bot queries count as activity).

**MongoDB Atlas.** Pricing: https://www.mongodb.com/pricing. Limits: https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/, both read 2026-12-25. It runs MongoDB 8.0. If the bot stays on Atlas, it uses a community Effect wrapper on the `mongodb` driver (doubleloop-io/effect-mongodb). Staying removes the migration, but the bot keeps no backups and a document model.
