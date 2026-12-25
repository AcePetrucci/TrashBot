# TrashBot Rewrite

Label: `wayfinder:map`

Charted: 2026-12-25T12:14-03:00
Last worked: 2026-12-25T13:49-03:00

## Destination

A build-ready spec for one TypeScript project on Effect v4 that replaces both TrashBot v1 and TrashBotAPI. Every decision is locked: architecture, Discord layer, database, hosting and deploy, data migration and cutover. The build is a later effort.

## Notes

- **Vocabulary** is in [GLOSSARY.md](../../../GLOSSARY.md): Server, Quote, Speaker, Quote Number, Custom Command, Creator, Bot Command, Invocation (Prefix, Slash). Grilling tickets call the Skill tool for "grilling" and "domain-modeling"; research tickets for "research".
- **Reference code:** TrashBot v1 is this repo's `master` (tag it `v1-final` before the rewrite replaces it). TrashBotAPI is `../TrashBotAPI`. Both stay readable until the cutover.
- **Settled at charting (Ace, 2026-12-25):**
  - Home: this repo. The rewrite goes on a branch that later replaces `master`; TrashBotAPI is archived after the cutover. `.scratch/maps/` is tracked and public; `knowledge/`, `handoffs/` and `specs/` stay private through `.git/info/exclude`.
  - Scope: feature parity minus everything `!nh`. Known bugs get fixed, not ported.
  - One package, one deployable, no network API: persistence is an internal Effect service.
  - Prefix Invocation is a must; Slash stays too. So the bot holds an always-on gateway connection.
  - No data lost: every Quote (soft-deleted ones too, they keep their Quote Numbers) and every Custom Command, also for Servers the bot left. `serverconfigs` holds only `!nh` data, so it is dropped. The migration is complete when per-Server counts match the source.
  - Lists never use a hosted file.
- **Criteria for every hosting and database option:**
  - $0 per month preferred, up to about $5 allowed.
  - Deploy on `git push`, no server to maintain.
  - One fast step from Ace's PC to stop production and to start it again. Dev mode uses the same Discord application, so production stops while Ace develops locally.
  - The database is easy to inspect from Ace's PC.
- **Private data:** Quotes are friends' words. Data exports and snapshots never go under `.scratch/maps/`, which is public.

## Decisions so far

- [Effect v4 and Discord libraries](issues/01-effect-v4-and-discord.md): Effect v4 is stable (4.0.0, 2026-10-01; many modules still `@stability unstable`). dfx supports v4 natively; discord.js 14 needs a bridge we would own.
- [Hosting options for an always-on bot](issues/02-hosting-options.md): Fly.io Free (about $2.19 of a $5 monthly allowance, card required) and Railway (Free $0 with tight limits, Hobby $5 flat) fit; Northflank Sandbox is a maybe. Render, Koyeb, Hetzner and Oracle are out.
- [Database options](issues/03-database-options.md): Turso/libSQL ($0, no host disk, web dashboard) and SQLite on a volume with Litestream ($0, ties the database to the host) lead; Neon fits only with caching (sleeps after 5 min). Effect v4 drivers exist for all three, all `@stability unstable`.
- [Atlas snapshot and data profile](issues/04-atlas-snapshot.md): Snapshot taken outside the repo; 329 Quotes and 207 Custom Commands in 6 Servers, about 117 KiB, clean against the v1 schemas. Two problems: 22 extra live Custom Command rows under duplicate names, and 10 live Custom Commands too long for v1's embed title.
- [v1 behaviour inventory](issues/05-v1-behaviour-inventory.md): 14 Bot Commands across Prefix and Slash, and 38 bugs (B01–B38). The worst: GraphQL injection lets any member delete every Quote, and Slash commands register only on a Server join. There is no general help, and `!trash` exists only in the status text.
- [Who may do what](issues/09-permissions.md): Any member adds and deletes Quotes and Custom Commands, as in v1. `!setStatus` goes; the status is config. Any later check lives in the bot, the same for Prefix and Slash.
- [Choose hosting and database](issues/06-hosting-and-database.md): Fly.io Free in `iad` and Turso in `aws-us-east-1`, no volume. Backups: a weekly SQL dump that the bot posts to a private Discord channel, plus `pnpm db:dump` before every migration. The local dev bot uses the production database.
- [Choose the Discord layer](issues/07-discord-layer.md): dfx directly, exact-pinned with Effect v4, gateway only, intents `Guilds`, `GuildMessages`, `MessageContent`, Server-only. Slash commands register on every start. One Invocation service owns the Discord side; handlers never import dfx ([ADR 0001](../../../docs/adr/0001-dfx-for-discord.md)).
- [Data model](issues/08-data-model.md): The tables are `quotes` and `custom_commands`, with no Server table. Quotes are soft-deleted, except that a delete of the highest live Quote Number removes the row and frees the number. Custom Commands are hard-deleted, and their names match without case, one per Server. The migration keeps the duplicate row that v1 shows. Its check compares counts and every row.
- [How members browse lists](issues/10-list-browsing.md): A public embed of 10 entries with ◀ ▶, plus an Export button that sends the whole list as an ephemeral `.txt`. Any member turns the pages. The buttons are stateless (the page is in the `custom_id`) and never expire.

## Not yet specified

- **Migration and cutover:** the script, dry runs against a copy, the switch-over order (stop v1, migrate, start v2), Atlas shutdown, archiving TrashBotAPI. 32 Custom Commands store Discord attachment URLs; signed ones expire, so they may need a re-upload or a check.
- **Dev workflow:** how a local run takes over from production with the same token and hands back (`fly machine stop` / `start`); an owner-only guard during dev, or none; how the schema is created and changed (Effect's SQL migrator on start, or a script). Settled: the local bot uses the production database, and schema changes run on a copy first.
- **Deploy pipeline:** CI (Fly deploy through GitHub Actions), where secrets live, where the bot's status text is set, where the weekly dump job and its channel ID live. Settled: Slash commands register on every start, so the deploy has no registration step.
- **Observability:** logs and error reporting. v1 swallows every error, so failures are invisible.
- **Testing strategy** with Effect: test layers for the Invocation service and for persistence.
- **Project tooling:** pnpm, tsconfig, lint and format, the Node version.
- **The final spec document:** its shape and where it lives.

## Out of scope

- Everything `!nh`: commands, timer, server config.
- New features, for example recording who added a Quote, or a web dashboard.
- Restricting who may delete Quotes or Custom Commands: "anyone for now" (Ace). The Moderator definition is ready in [Who may do what](issues/09-permissions.md).
