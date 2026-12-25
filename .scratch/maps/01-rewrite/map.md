# TrashBot Rewrite

Label: `wayfinder:map`

Charted: 2026-12-25T12:14-03:00
Last worked: 2026-12-25T16:16-03:00
Status: closed (2026-12-25)

## Destination

**Reached 2026-12-25.** The spec is `.scratch/specs/rewrite/spec.md` (private); the build starts from the `build` topic in `.scratch/knowledge/`.

A build-ready spec for one TypeScript project on Effect v4 that replaces both TrashBot v1 and TrashBotAPI. Every decision is locked: architecture, Discord layer, database, hosting and deploy, data migration and cutover. The build is a later effort.

## Notes

- **Vocabulary** is in [GLOSSARY.md](../../../GLOSSARY.md): Server, Creator, Quote, Author, Quote Number, Custom Command, Bot Command, Invocation (Prefix, Slash). Grilling tickets call the Skill tool for "grilling" and "domain-modeling"; research tickets for "research".
- **Reference code:** TrashBot v1 is this repo's `master`, tagged `v1-final` locally (Ace pushes the tag). TrashBotAPI is `../TrashBotAPI`. Both stay readable until the cutover.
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
- [Bot Command catalogue](issues/11-bot-command-catalogue.md): Every v1 Bot Command stays with its names, plus `!delquote`, `!delcommand` and help under `!trash` / `/trash`. Replies are embeds without a Prefix loading message, `[REDACTED]` shows as in v1, and **Author** replaces Speaker (`author_id`).
- [Discord attachment links in Custom Commands](issues/12-discord-attachment-links.md): No file is lost. All 32 stored attachment links return 404, but Discord's undocumented refresh endpoint gives a working 24-hour link for each, without channel access; the 5 media-proxy links work as stored.
- [Migration and cutover](issues/13-migration-and-cutover.md): Atlas is frozen (both Heroku dynos are off), so a script in the rewrite repo migrates a fresh snapshot into Turso as soon as the data slice exists, and the go-live comes later. Fixes go forward only. Texts migrate unchanged, and the bot refreshes attachment links at send time.
- [Dev workflow](issues/14-dev-workflow.md): `pnpm dev` stops production, runs the bot in watch mode, and starts production again on exit. The bot never migrates: `pnpm db:migrate` dumps first, and the bot refuses a schema that does not match its code. On a copy, the bot answers only Ace.
- [Deploy pipeline and config](issues/15-deploy-and-config.md): A push to `master` checks, then deploys from GitHub Actions with a token only `master` can use; secrets live in Fly, plain config in `fly.toml`, and the `DATABASE_URL` scheme alone marks a copy. Refusals exit non-zero and Fly stops after 10 retries; the weekly dump runs in the bot, and the first deploy is the go-live.
- [Logs and error reporting](issues/16-logs-and-errors.md): Fly's 7-day log stream only, logfmt, ids but never user text. Alerts go to a private channel, deduped on its last message; members see a generic error with a ref. Because dfx retries a fatal gateway close forever, start-up adds a pre-flight check and a 2-minute READY deadline.
- [Project tooling and tests](issues/17-tooling-and-tests.md): Node 26.15.1 runs the `.ts` source directly, with no build step and `node --watch` in dev; pnpm 12 pins both Node and itself. TypeScript 7, oxlint and oxfmt through `@effect/tsgo`; `@effect/vitest` on in-memory libSQL with `TestClock`; `pnpm check` gates locally and in CI, and upgrades are by hand.

- [The build spec](issues/18-build-spec.md): One private spec in `.scratch/specs/rewrite/` restates every rule and links each reason; it is deleted after the build, so [ADR 0002](../../../docs/adr/0002-dev-takes-production-over.md), [ADR 0003](../../../docs/adr/0003-quote-deletion.md) and the v2 `README.md` hold what outlives it. 7 slices on a `rewrite` branch; build-ready by a coverage audit proven on a planted gap and cold reads down to no blocking question.

## Not yet specified

Nothing: every patch is now a ticket.

## Out of scope

- Everything `!nh`: commands, timer, server config.
- New features, for example recording who added a Quote, or a web dashboard.
- Restricting who may delete Quotes or Custom Commands: "anyone for now" (Ace). The Moderator definition is ready in [Who may do what](issues/09-permissions.md).
