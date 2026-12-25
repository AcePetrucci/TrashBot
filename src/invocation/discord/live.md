# live

The only dfx code. Everything outside `src/invocation/discord/` talks to Discord through
`DiscordApi`, `Servers`, `BotUser` and a per-Invocation `Transport`.

- **Two REST instances.** The pre-flight runs on a REST-only layer, before any gateway exists.
  dfx's `DiscordLive` starts the Sharder when its layer builds, so the gateway phase is a second
  layer with its own REST client.
- **READY comes through dfx's `DispatchHook`.** The hook runs for each dispatch before dfx
  publishes it, so it cannot miss a READY that arrives before a subscriber. It completes the
  `Deferred` that `awaitReady` waits on.
- **Gateway payloads are decoded with Schema** (`mapping.ts`), so the mapping reads only the
  fields it needs, and the table test runs on plain JSON fixtures with synthetic ids.
- **A member who left** is a `getGuildMember` answer of `10007 Unknown Member` or
  `10013 Unknown User`. Any other failure is a `DiscordError`, which makes the Invocation an
  unexpected error.
- **Registration:** a bulk `PUT` on every start counts only commands that do not exist yet
  against Discord's 200 creates a day ("Commands that do not already exist will count toward
  daily application command create limits", docs.discord.com, bulk overwrite section).
