# Effect v4 and Discord libraries

Type: research
Status: resolved
Blocked by: —

## Question

The bot must be written on Effect v4 and must keep Prefix Invocation, so it holds a gateway connection with the Message Content intent.

Establish:

1. What is the release state of Effect v4 today: beta, release candidate or stable? Which packages make up the v4 ecosystem (platform, Node runtime, config, SQL clients, schema, CLI), and which of them are still missing or unstable on v4?
2. Which Discord libraries are usable from Effect v4?
   - **dfx** (the Effect-native Discord library): does a version support Effect v4? Does it cover the gateway, Message Content, message components (buttons) and Slash command registration?
   - **discord.js 14** (or later) wrapped in Effect: what does the wrapping cost, and are there maintained examples or helper libraries?
   - Any other option worth a look.
3. For each Discord option: maintenance activity, the size of its community, and how it handles reconnects and rate limits.
4. What changed from Effect v3 to v4 that affects code written from v3-era examples and docs?

Primary sources only: official docs, release notes, repositories, changelogs. Date every claim about a release state.

This gates the Discord layer ticket.

## Answer

All sources checked 2026-12-25, unless a different date is given.

**Verdict**

- Effect v4 is stable. `effect@4.0.0` shipped 2026-10-01. The current version is `4.2.2` (2026-12-23), on the npm `latest` tag.
- In v4, platform, CLI, SQL core, Schema and Config are part of `effect` itself. Only drivers and runtimes stay separate (`@effect/platform-node`, `@effect/sql-*`). Many of these modules (`http`, `cli`, `sql`, `socket`, `schema`, `persistence`) are `@stability unstable`: minor releases can break them.
- dfx supports Effect v4. Since `1.1.0` (2026-10-02) its peer dependency is `effect ^4.0.0`. It covers the gateway, configurable intents (Message Content included), buttons, modals and Slash command registration. It has one maintainer, Tim Smart, who is also an Effect core maintainer.
- Effect itself now ships `@effect/chat-discord` (first published 2026-11-16). It is an unstable `effect/chat` adapter built on dfx, so it is a layer above dfx, not a replacement.
- discord.js 14 is the largest and most active option. There is no maintained Effect wrapper for it. We would own the bridge between its events and promises and Effect.
- Most v3-era examples do not compile on v4. Services, error handling, forking, `Either`, Schema and import paths all changed.

### 1. Effect v4 release state and packages

- **Stable since 2026-10-01.** The 4.0.0 changelog entry says: "Effect 4.0 is the first stable release of Effect v4. It replaces the 4.0.0 beta and release-candidate series." Timeline: `4.0.0-beta.0` 2026-02-18, `4.0.0` 2026-10-01, `4.1.0` 2026-10-29, `4.2.0` 2026-12-02, `4.2.2` 2026-12-23. Sources: https://registry.npmjs.org/effect, https://github.com/Effect-TS/effect/blob/main/packages/effect/CHANGELOG.md
- **v3 still gets patches.** `3.22.6` (2026-12-02) is on the npm `prev` tag. Source: https://registry.npmjs.org/effect
- **Repository.** v4 now lives on `main` of `Effect-TS/effect`. The `Effect-TS/effect-smol` repo, where v4 started, has had no pushes since 2026-07-14. Sources: https://github.com/Effect-TS/effect, https://github.com/Effect-TS/effect-smol
- **One version for all packages.** "Use the same version of `effect` and every `@effect/*` package." Source: 4.0.0 changelog entry (URL above).
- **Merged into `effect`.** `@effect/platform`, `@effect/rpc`, `@effect/cluster`, `@effect/cli`, `@effect/sql`, `@effect/workflow`, `@effect/experimental` and others are now in `effect`. You import them as `effect/http`, `effect/cli`, `effect/sql`, `effect/socket`, `effect/schema`, `effect/persistence`, and so on. `Schema`, `Config` and `ConfigProvider` are core modules (`packages/effect/src/Schema.ts`, `Config.ts`). Sources: https://github.com/Effect-TS/effect/blob/main/MIGRATION.md, https://github.com/Effect-TS/effect/blob/main/packages/effect/package.json
- **Separate packages that remain.** `@effect/platform-node` (and `-bun`, `-deno`, `-browser`), the SQL drivers `@effect/sql-pg`, `-sqlite-node`, `-libsql`, `-mysql2`, `-mssql`, `-d1`, `-pglite`, `-clickhouse`, plus `@effect/vitest` and `@effect/opentelemetry`. All are at `4.2.2`. Sources: npm registry pages for each package; https://github.com/Effect-TS/effect/tree/main/packages
- **Packages left on v3, do not use with v4.** The npm `latest` tag of `@effect/platform` is `0.97.2`, of `@effect/sql` `0.52.1` and of `@effect/cli` `0.77.2`. These are v3-line packages. `@effect/schema` was last published 2024-10-16. Source: https://registry.npmjs.org/@effect/platform (and the others the same way)
- **Stability tags.** "`@stability unstable` means an API may receive … breaking changes in minor releases." The unstable list includes `cli`, `http`, `persistence`, `schema`, `socket`, `sql`. "Modules in packages other than `effect` are currently `@stability unstable`." So `@effect/platform-node` and all SQL drivers are unstable. Source: https://github.com/Effect-TS/effect/blob/main/MIGRATION.md
- **SQL notes.** `@effect/sql-pg` has its own PostgreSQL client and no longer depends on `pg`. `@effect/sql-sqlite-node` uses `node:sqlite` and needs Node 22.16 or newer. Source: 4.0.0 changelog entry.
- **Toolchain.** TypeScript 5.9 or newer. TypeScript 7 is recommended. Source: 4.0.0 changelog entry.
- **Docs.** effect.website serves v4 docs by default (`/docs/v4`). v3 docs stay at `/docs/v3`. Source: https://effect.website/docs
- **Missing pieces.** I found no package of the listed kinds (platform, Node runtime, config, SQL, schema, CLI) that is missing on v4. The only gap is stability: much of this surface is `unstable`.

### 2. Discord libraries usable from Effect v4

**dfx** (https://github.com/tim-smart/dfx)

- **v4 support.** `1.0.0` (2026-02-20) targeted `effect 4.0.0-beta.6`. `1.1.0` (2026-10-02) moved to `effect ^4.0.0`. The current version is `1.1.2` (2026-11-25), peer dependency `effect ^4.0.0`. The last dfx release for v3 was `0.127.0` (2025-11-10). Source: https://registry.npmjs.org/dfx
- **Gateway.** `DiscordGateway` provides `fromDispatch` / `handleDispatch` for any dispatch event, `MESSAGE_CREATE` included. It has a sharder, a resume state store and a `DispatchHook` for at-least-once handling. Sources: https://github.com/tim-smart/dfx/blob/main/src/DiscordGateway.ts, https://github.com/tim-smart/dfx/blob/main/README.md
- **Message Content.** Intents are configurable through `DiscordConfig` (`gateway.intents`). The default is `GatewayIntentBits.Guilds` only, so we must add `GuildMessages` and `MessageContent` ourselves. `Intents.fromList` is the helper for this. Sources: https://github.com/tim-smart/dfx/blob/main/src/DiscordConfig.ts, https://github.com/tim-smart/dfx/blob/main/src/Helpers/intents.ts
- **Components and Slash commands.** `Ix.global`, `Ix.guild`, `Ix.messageComponent`, `Ix.modalSubmit` and `Ix.autocomplete` exist. Interactions can arrive through the gateway or through HTTP webhooks. Source: https://github.com/tim-smart/dfx/blob/main/src/Interactions/definitions.ts
- **Registration timing.** `InteractionsRegistry.register` calls `bulkSetApplicationCommands` each time it runs, which means on every start. Guild commands also sync on each `GUILD_CREATE`. This matters for the map's open point "register on deploy, not on every start". The REST client also exposes `bulkSetApplicationCommands` directly, so a separate deploy script can do the registration. I did not verify an option that turns off the sync at start. Source: https://github.com/tim-smart/dfx/blob/main/src/Interactions/gateway.ts
- **API style.** The REST client is generated from Discord's OpenAPI spec (`src/DiscordREST/Generated.ts`). Types come from `discord-api-types`. There is no object cache like discord.js has. Optional cache modules exist (`src/Cache`).

**@effect/chat-discord** (https://github.com/Effect-TS/effect/tree/main/packages/chat/discord)

- `4.2.2`, first published 2026-11-16. Peer dependencies: `dfx ^1.1.2` and `effect ^4.2.2`. It is an adapter for the unstable `effect/chat` API (added in 4.1.x, PR #10581): one bot model across Slack, Discord, Telegram, Teams and WhatsApp. It has buttons, selects, modals and Slash commands. Its README says the adapter reads message text and needs the privileged Message Content intent. Sources: https://registry.npmjs.org/@effect/chat-discord, the package README, CHANGELOG line for #10581.
- Trade-off: it is a cross-platform abstraction for a bot that runs only on Discord. Its API is unstable, and it is very new (727 downloads in the week of 2026-12-18 to 2026-12-24).

**discord.js 14 in Effect**

- `14.29.0` released 2026-12-23. It needs Node 18 or newer. v15 exists only as `dev` and `pr-*` prereleases (latest `dev` build 2026-12-24). `main` declares Node 24.17 or newer, so v15 will raise the Node floor. Sources: https://registry.npmjs.org/discord.js, https://github.com/discordjs/discord.js/blob/main/packages/discord.js/package.json
- **No helper library.** An npm search for "effect discord" and "discord.js effect" (2026-12-25) found no Effect wrapper for discord.js. I found no maintained example in Effect-TS repos. A third-party example may exist and I did not find it (unverified).
- **Wrapping cost (my analysis, not from a source).** We would write and own these parts. A scoped Layer that calls `client.login` and `client.destroy`. A bridge that turns `client.on(...)` events into a `Stream` or into forked handlers. `Effect.tryPromise` around every REST call, with our own tagged errors. Our own Schema types where we want them, because discord.js classes are not Schema values. Reconnects, rate limiting and caching happen inside discord.js, so Effect cannot trace, interrupt or test them. The test layer must fake the `Client`.

**Other option**

- **`@discordjs/core` + `@discordjs/ws` + `@discordjs/rest`** (core `2.8.0`, 2026-12-23; ws `2.0.4`; rest `2.6.3`). This is the thin layer under discord.js, with no caches. It is easier to wrap than the full `Client`, but it has the same bridge cost. Sources: https://registry.npmjs.org/@discordjs/core, https://registry.npmjs.org/@discordjs/ws

### 3. Maintenance, community, reconnects, rate limits

| | dfx | discord.js |
|---|---|---|
| GitHub stars / forks | 152 / 7 | 26,861 / 4,073 |
| Open issues + PRs | 2 | 161 |
| Last push | 2026-11-25 | 2026-12-25 |
| npm downloads, 2026-12-18 to 24 | 13,671 | 2,653,248 |
| Contributors | tim-smart 585 commits, 4 others with 1 each | large team |

Sources: https://api.github.com/repos/tim-smart/dfx, https://api.github.com/repos/discordjs/discord.js, https://api.npmjs.org/downloads/point/last-week/dfx, https://api.npmjs.org/downloads/point/last-week/discord.js

- **dfx activity.** Recent commits: 2026-10-19 (`DispatchHook`, effect 4.0.5), 2026-10-29 (effect 4.1.0), 2026-11-25 (gateway fix for stalled close handshake or HELLO). It follows Effect releases closely. The bus factor is one person. Effect itself now depends on dfx through `@effect/chat-discord`, which is a signal that the core team keeps it alive (my inference). Source: https://github.com/tim-smart/dfx/commits/main
- **dfx reconnects.** The socket reconnects with `Schedule.exponential(500)` capped at 10 s. The shard RESUMEs from the stored sequence and reconnects if HELLO does not arrive within 30 s. After repeated failures it backs off from 1 s, doubling up to 2 minutes, before the next IDENTIFY or RESUME. IDENTIFY is rate-limited (default 1 per 5 s). Sources: `src/DiscordGateway/DiscordWS.ts`, `src/DiscordGateway/Shard.ts`, `src/DiscordConfig.ts`, README "Handling dispatches before they are stored for RESUME".
- **dfx rate limits.** There is a global REST limiter and per-route buckets learned from response headers. On 429 it waits for `retry-after` and retries. The bucket store is a service (`RateLimitStore`, in memory by default). Source: `src/DiscordREST.ts`, `src/RateLimit.ts`.
- **discord.js reconnects.** `@discordjs/ws` `WebSocketShard` handles resume, reconnect and invalid session, with guards against fast reconnect loops. Source: https://github.com/discordjs/discord.js/blob/main/packages/ws/src/ws/WebSocketShard.ts
- **discord.js rate limits.** `@discordjs/rest` queues requests per bucket (`SequentialHandler`, `BurstHandler`), with global delays and sublimits. Source: https://github.com/discordjs/discord.js/tree/main/packages/rest/src/lib/handlers
- **Community size in chat.** dfx has its own Discord server (badge in the README). I did not verify its member count. The discord.js server size is also unverified.

### 4. v3 to v4 changes that break v3-era code

Source for all items: https://github.com/Effect-TS/effect/blob/main/MIGRATION.md and the guides in https://github.com/Effect-TS/effect/tree/main/migration

- **Imports.** `@effect/platform`, `@effect/sql` and `@effect/cli` imports become `effect/http`, `effect/sql`, `effect/cli`, and so on. The beta-era `effect/unstable/*` paths were also removed (rc.118 era, PR #8354), with no compatibility exports. So both v3 examples and v4-beta examples can have wrong imports.
- **Services.** `Context.Tag`, `Context.GenericTag`, `Effect.Tag` and `Effect.Service` are all replaced by `Context.Service` (`migration/services.md`). `FiberRef` is replaced by `Context.Reference` (`migration/fiberref.md`).
- **Errors.** `catchAll` becomes `catch`, `catchAllCause` becomes `catchCause`, `catchAllDefect` becomes `catchDefect`, `catchSome` becomes `catchFilter`. `Cause` has a flat structure (`migration/error-handling.md`, `migration/cause.md`).
- **Forking.** `Effect.fork` becomes `forkChild`, `forkDaemon` becomes `forkDetach`. `forkAll` was removed (`migration/forking.md`).
- **Either becomes Result.** `effect/Either` is now `effect/Result`. `Option` and `Result` are no longer Effects: you cannot `yield*` them in `Effect.gen`. Use `Effect.fromOption` / `Effect.fromResult`. `Ref`, `Deferred`, `Fiber` and `Config` are also no longer Effect subtypes (`migration/yieldable.md`).
- **Runtime.** `Runtime<R>` was removed. Use `Effect.runForkWith(context)` (`migration/runtime.md`).
- **Layers.** Nested `Effect.provide` calls now reuse layers already built by an enclosing provide. `{ local: true }` opts out (`migration/layer-memoization.md`).
- **Process lifetime.** The core runtime keeps the Node process alive while fibers wait (`migration/fiber-keep-alive.md`).
- **Schema.** Schema v4 is a new implementation. `ParseResult` is split into `SchemaIssue` and `SchemaParser`. `Schema.brand` is type-only (4.0.0 changelog). See `migration/schema.md`.
- **Other renames.** `partition` and `separate` now return `[successes, failures]`, which is the reverse of the old order (4.0.0 changelog, #8583). A full per-API rename map is at `migration/v3-to-v4.md`.
- **Practical effect.** v3 tutorials, blog posts and most answers from AI models trained before late 2026 will produce code that does not compile. The effect.website v4 docs and the migration map are the references to trust.
