# dfx for Discord, behind one Invocation service

The bot talks to Discord through dfx, the Effect-native Discord library, and not through discord.js, the library most Discord bots use. discord.js would need an Effect bridge that we would own for ever, and its reconnects, rate limits and client would stay hidden from Effect and from tests. dfx has one maintainer. That risk is acceptable for two reasons: Effect's own `@effect/chat-discord` is built on dfx, and only one Invocation service imports dfx, so a move to `@discordjs/core` stays local.

## Considered options

- **discord.js 14, or `@discordjs/core`, wrapped in Effect:** the largest community, but no maintained wrapper exists.
- **`@effect/chat-discord`:** a cross-platform chat abstraction over dfx. It is unstable, and TrashBot runs only on Discord.

## Consequences

- Bot Command handlers never import dfx. They get parsed arguments and reply operations from the Invocation service.
- `effect`, every `@effect/*` package and `dfx` have exact version pins and upgrade together in one commit.
