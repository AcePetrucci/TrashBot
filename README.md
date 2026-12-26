# TrashBot

A Discord Server bot I made for me and my friends, but even so, written like a real world application.

It keeps each Server's Quotes and the Custom Commands its members make, and answers both the
Prefix form (`!quote`) and the Slash form (`/quote`). `!trash` or `/trash` shows the help.

Version 2 is a rewrite in TypeScript on Effect v4 and dfx. It no longer consumes the
[TrashBotAPI](https://github.com/AcePetrucci/TrashBotAPI): the bot runs as one process on one
Fly.io Machine (`iad`), next to its Turso database (`aws-us-east-1`). The words this project
uses are in [GLOSSARY.md](GLOSSARY.md), and the decisions behind it are in
[docs/adr/](docs/adr/).

## Built With
 - TypeScript 7, run directly by Node 26 with no build step
 - [Effect](https://effect.website) 4.2
 - [dfx](https://github.com/tim-smart/dfx) 1.1, for the Discord gateway and REST API
 - [Turso](https://turso.tech) (libSQL), for the data
 - [Fly.io](https://fly.io), for the bot
 - Vitest 5, oxlint and oxfmt

## Installation
```bash
# pnpm 12.30.1 downloads and runs the Node version that package.json pins (no Corepack)
$ npm install -g pnpm@12.30.1

# also installs the pre-commit hook: oxfmt and oxlint on the staged files
$ pnpm install
```

Copy `.env.example` to `.env` (git ignores it) and fill it in:

| Key | What |
|---|---|
| `DISCORD_TOKEN` | The bot token. One Discord application, shared with production |
| `DATABASE_URL` | `libsql://…` is production; `file:…` is a local copy; any other scheme is refused |
| `DATABASE_AUTH_TOKEN` | This PC's token for the production database (Fly has its own) |
| `OWNER_ID` | Your Discord user id: on a copy, the bot answers only this user |
| `BACKUP_CHANNEL_ID` | Private channel for the weekly dump; it must hold only the bot's dumps |
| `ALERT_CHANNEL_ID` | Private channel for alerts; never the backup channel |
| `SNAPSHOTS_DIR` | The private folder for dumps and the local copy, outside the repo |

Optional: `BOT_STATUS` (default `!trash for help`) and `LOG_LEVEL` (default `Info`).

`pnpm dev`, `pnpm prod:stop` and `pnpm prod:start` also need
[flyctl](https://fly.io/docs/flyctl/install/), logged in with `fly auth login`. In the backup
and alert channels the bot needs View Channel, Send Messages, Attach Files and Read Message
History, and the Message Content intent must stay on in the Developer Portal.

## Running the Bot
```bash
# stop production, run the bot in watch mode as "Development Mode",
# and start production again on Ctrl+C
$ pnpm dev

# the same against a local copy of the database: make the copy first
$ pnpm db:copy
$ pnpm dev --db copy

# type check, lint, format check and tests
$ pnpm check
```

A push to `master` deploys. Every script, the deploy, the schema-change runbook and the backups
are in [docs/operations.md](docs/operations.md).
