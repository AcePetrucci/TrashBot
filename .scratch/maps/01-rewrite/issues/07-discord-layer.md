# Choose the Discord layer

Type: grilling
Status: resolved 2026-12-25
Blocked by: [Effect v4 and Discord libraries](01-effect-v4-and-discord.md)

## Question

How does the bot talk to Discord: dfx (Effect-native), discord.js wrapped in an Effect service, or another option the research surfaces?

Decide with the Effect v4 release state in view. If v4 is not stable, also decide whether to start on it anyway, and how the project absorbs breaking changes.

Also: v1 does not request the `MESSAGE_CONTENT` intent ([v1 behaviour inventory](05-v1-behaviour-inventory.md)). Prefix Invocation needs it, so the chosen layer must request it, and the Developer Portal toggle must be on.

## Answer

Resolved with Ace, 2026-12-25 (grilling).

**Verdict:** The bot uses dfx `1.1.x` directly, on Effect v4, through the gateway only. One Invocation service owns the Discord side, so Bot Command handlers never import dfx. The reasons are in [ADR 0001](../../../../docs/adr/0001-dfx-for-discord.md).

### Decisions

- **Library: dfx directly.** discord.js 14 or `@discordjs/core` needs a bridge that we would own for ever: events to `Stream`, `Effect.tryPromise` around every call, our own errors, a faked `Client` in tests. Its reconnects and rate limits would also stay hidden from Effect. `@effect/chat-discord` is a cross-platform abstraction (unstable, first published 2026-11-16) for a bot that runs only on Discord. The dfx risk is its single maintainer. Two facts make it acceptable: Effect's own `@effect/chat-discord` is built on dfx, and the Invocation service boundary keeps a move to `@discordjs/core` local.
- **Effect v4 release state.** Stable since `4.0.0` (2026-10-01), so the ticket's "start on an unstable v4" branch does not apply. Many modules are still `@stability unstable` ([Effect v4 and Discord libraries](01-effect-v4-and-discord.md)).
- **Version policy.** `effect`, every `@effect/*` package and `dfx` get exact pins, with no `^`. They upgrade together in one deliberate commit that passes the type check and the tests. No dependency bot. The reason: unstable modules can break in a minor release, and Effect requires one version across its packages.
- **Intents:** `Guilds`, `GuildMessages`, `MessageContent`. Nothing else.
  - No `GuildMembers`: a REST fetch of one member does not need it, and `!quoteratio` takes the member from the message's mentions.
  - No `DirectMessages`: the bot is Server-only. Slash command definitions set `contexts` to guild only. This fixes B38.
  - The Message Content toggle in the Developer Portal is already on (Ace, 2026-12-25). The bot is in fewer than 100 Servers, so it needs no verification.
- **Slash registration: one bulk global `PUT` on every start**, dev mode included. dfx's `InteractionsRegistry` does this by default. A failure is logged and does not block the start. The live definitions then always match the code that runs: the local bot's during a dev session, production's after the hand-back. This fixes B36. It replaces the map's earlier note "register on deploy, not on every start".
- **Transport: gateway only.** Interactions arrive on the same gateway connection as Prefix messages. There is no HTTP interactions endpoint, so the Fly Machine has no public port and no signature check.
- **Cache.**
  - Servers: dfx's in-memory guild cache, filled by the `GUILD_CREATE` events that `Guilds` delivers. No REST calls.
  - Members: one REST fetch per member, memoized inside one Invocation, like v1's `_fetchMember`. There is no member cache across Invocations. Add one only if logs show rate-limit waits.
- **Boundary: one Invocation service.** It turns a `MESSAGE_CREATE` (Prefix) or a Slash interaction into one shape, and it owns the four v1 reply steps: loading (a channel message, or `deferReply`), final (an edit), error before loading, error after loading. Handlers get the parsed arguments and these reply operations. They depend only on this service and on persistence. The Prefix and Slash difference lives in this one place, and a handler test needs no fake REST client.

`GLOSSARY.md` is unchanged: **Invocation** already names what the boundary service owns.

### Moved

- Whether a reply shows the Server name (v1 did): [Bot Command catalogue](11-bot-command-catalogue.md). This ticket decides only where the name comes from.
- How a Prefix message is parsed into arguments, and whether messages from bots are ignored: [Bot Command catalogue](11-bot-command-catalogue.md).

### Changed later

- [Bot Command catalogue](11-bot-command-catalogue.md) drops the Prefix loading message. Prefix sends only the final reply, so it has no "error after loading" path. Slash still defers.
