# Choose the Discord layer

Type: grilling
Status: open
Blocked by: [Effect v4 and Discord libraries](01-effect-v4-and-discord.md)

## Question

How does the bot talk to Discord: dfx (Effect-native), discord.js wrapped in an Effect service, or another option the research surfaces?

Decide with the Effect v4 release state in view. If v4 is not stable, also decide whether to start on it anyway, and how the project absorbs breaking changes.

Also: v1 does not request the `MESSAGE_CONTENT` intent ([v1 behaviour inventory](05-v1-behaviour-inventory.md)). Prefix Invocation needs it, so the chosen layer must request it, and the Developer Portal toggle must be on.

## Answer
