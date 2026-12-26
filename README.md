# TrashBot

A Discord bot for a few friends' Servers. It keeps each Server's Quotes and the Custom Commands
its members make, and answers both `!quote` (Prefix) and `/quote` (Slash). The words are in
[GLOSSARY.md](GLOSSARY.md); the reasons that outlive the build are in [docs/adr/](docs/adr/).

One TypeScript process on Effect v4 and dfx, run by Node with no build step. It lives on one
Fly.io Machine (`trashbot`, `iad`) and keeps its data in Turso (libSQL, `aws-us-east-1`).

## Setup

1. Install pnpm 12.30.1 with `npm install -g pnpm@12.30.1` (no Corepack). `package.json` pins
   both: `packageManager` pins pnpm, and `devEngines.runtime` pins Node, which pnpm downloads and
   runs every script with. Then `pnpm install`; it installs the lefthook pre-commit hook (oxfmt
   and oxlint on staged files).
2. Copy `.env.example` to `.env` (git ignores it) and fill it in:

   | Key | What |
   |---|---|
   | `DISCORD_TOKEN` | The bot token. One Discord application, shared with production |
   | `DATABASE_URL` | `libsql://…` is production; `file:…` is a local copy; any other scheme is refused |
   | `DATABASE_AUTH_TOKEN` | The `.env` token of the production database (Fly has its own) |
   | `OWNER_ID` | Your Discord user id: on a copy, the bot answers only this user |
   | `BACKUP_CHANNEL_ID` | Private channel for the weekly dump; it must hold only the bot's dumps |
   | `ALERT_CHANNEL_ID` | Private channel for alerts; never the backup channel |
   | `SNAPSHOTS_DIR` | The private folder for dumps, the copy and the v1 archive, outside the repo |

   Optional: `BOT_STATUS` (default `!trash for help`) and `LOG_LEVEL` (default `Info`).
3. flyctl, logged in (`fly auth login`). `pnpm dev` and `pnpm prod:*` refuse without it.

In the backup and alert channels the bot needs View Channel, Send Messages, Attach Files and Read
Message History. The Message Content intent must stay on in the Developer Portal.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Stops the production Machine, waits for `stopped`, runs the bot in watch mode with the status "Development Mode", and on Ctrl+C starts the Machine again if it was running before. A stopped Machine stays stopped; a Machine between states is a refusal. Before the go-live (no app, or no Machine) it skips both steps. |
| `pnpm dev --db copy` | The same against `<SNAPSHOTS_DIR>/trashbot-copy.db`. On a copy the bot answers only `OWNER_ID`, never dumps, and alerts only log. |
| `pnpm prod:stop`, `pnpm prod:start` | Stop or start the production Machine by hand. |
| `pnpm db:migrate --target <prod\|copy>` | Runs the migrations. On `prod` it writes a dump first and stops when the dump fails. |
| `pnpm db:dump` | Writes `<SNAPSHOTS_DIR>/trashbot-<timestamp>.sql` from production. |
| `pnpm db:restore <file> --target <prod\|copy>` | Writes a dump into an empty target only. `copy` recreates the copy file first; for `prod`, empty the database in the Turso dashboard first. |
| `pnpm db:copy` | Writes `<SNAPSHOTS_DIR>/trashbot-copy.db` from production, over the last copy. |
| `pnpm check` | Type check, lint, format check and tests: the gate, here and in CI. |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` | The four parts of `pnpm check`. |
| `pnpm format` | Formats every file with oxfmt. |
| `pnpm start` | Runs the bot once, without the takeover or watch mode (Fly runs `node src/main.ts`). |
| `pnpm migrate-v1 <snapshot folder> --target <copy\|prod>` | Moves v1's data from an Atlas snapshot into an empty target and checks it. Deleted after the go-live. |

- **A crash, a closed terminal or a reboot during `pnpm dev`** leaves production down: run
  `pnpm prod:start`. A failed hand-back prints that command and exits non-zero.
- **The bot never migrates.** It refuses to start when the database's latest migration id
  differs from the code's, in either direction.
- **Snowflakes are text, timestamps are ISO 8601 UTC text.** Inspect data in the Turso dashboard;
  the Turso CLI needs WSL on Windows, and no script uses it.
- **Never `fly scale count 0`:** it destroys the Machine. Never add a second Machine: above $5 a
  month Fly bills the whole month.

## How it runs

- **Start order:** config, schema check, pre-flight (`GET /users/@me`, then the Message Content
  flag on `GET /applications/@me`), gateway with the Slash registration, and a 2-minute `READY`
  deadline. A failure in any step but the registration is a refusal: it logs, alerts where it
  can, and exits 1. `fly.toml` restarts on failure 10 times, then leaves the Machine stopped.
- **Then the weekly dump:** every Monday 06:00 UTC, and at once at start when the backup
  channel's last message is older than the last Monday 06:00 UTC.
- **Logs:** Fly's log stream only (7 days), logfmt, one line per Invocation with a ref. A member
  who hits an unexpected error sees only `Something went wrong. Try again later. (ref k3f9a)`;
  `fly logs | grep k3f9a` finds the cause. Logs and alerts never hold user text.
- **Alerts** go to the alert channel, deduped on its last message (same key, under 1 hour).

## Deploy

A push to any branch runs `pnpm check` in GitHub Actions, and the job `image` builds the
`Dockerfile` and checks that the image runs the pinned Node and holds no second Node. A push to
`master` (or a manual run on `master`) then runs `flyctl deploy --local-only --ha=false`: the
runner's Docker builds the image, so no Fly builder takes part. Fly's Depot builder refused
every build for this account (2026-12-25). The deploy token `FLY_API_TOKEN` lives in the
GitHub Environment `production`, limited to `master`. It expires on 2027-12-25 (one year,
`fly tokens create deploy -a trashbot -n github-actions -x 8760h`); after that the deploy job
fails red, and a new token goes into the same Environment secret. If it leaks, run
`fly tokens revoke`. CI holds no database token. Dumps never go to GitHub.

A deploy updates a stopped Machine and leaves it stopped; so does `fly secrets set`.

## Schema-change runbook

For every schema change:

0. Try it on a copy: `pnpm db:copy`, `pnpm db:migrate --target copy`, `pnpm dev --db copy`. Go on
   only when it works.
1. `pnpm prod:stop`
2. `pnpm db:migrate --target prod` (it dumps first)
3. Push to `master` and wait for a green deploy (the Machine stays stopped)
4. `pnpm prod:start`

Before each schema change and each go-live, run `pnpm outdated` and read Node's security
releases. Upgrades go by hand, one group per commit: `effect`, the `@effect/*` packages of the
same version (`@effect/platform-node`, `@effect/sql-libsql`, `@effect/vitest`) and `dfx` together;
Node in `package.json` and the `Dockerfile` together; pnpm in `packageManager` and the
`Dockerfile` together. `@effect/tsgo` pins the TypeScript and oxlint versions in its readme.

## Backups

The weekly dump in the backup channel, plus `pnpm db:dump` before every migration. Restore with
`pnpm db:restore <file> --target <prod|copy>` into an empty target. A dump holds the schema,
every row and `effect_sql_migrations`, so the schema check passes after a restore. Turso's
point-in-time restore is not part of the plan.

## Go-live list

Before the go-live:

1. `fly apps create trashbot` (if the name is taken, pick another and change `fly.toml`).
2. Fill `OWNER_ID`, `BACKUP_CHANNEL_ID` and `ALERT_CHANNEL_ID` in `fly.toml [env]`.
3. `fly secrets set --stage DISCORD_TOKEN=… DATABASE_URL=… DATABASE_AUTH_TOKEN=…`, with Fly's own
   database token.
4. In GitHub, the Environment `production` with the deployment-branch rule `master` only, and
   `FLY_API_TOKEN` from `fly tokens create deploy`.
5. Push the tag `v1-final`.
6. Nothing to run: the job `image` on the push of step 9 builds the image and fails if
   `pnpm install --prod` put a second Node in it. If it fails, set `runtimeOnFail` in the
   `Dockerfile`'s install.
7. `pnpm outdated`, and Node's security releases.
8. Delete both Heroku apps and the Atlas cluster. This must come before the rewrite reaches
   `master`: Heroku deploys every push to `master`.

9. Push `rewrite` to GitHub and check that its run has the jobs `check` and `image`, both green,
   and that `deploy` is skipped.

The go-live:

10. Fast-forward `master` to `rewrite` and push. The first deploy creates and starts the Machine.
11. Test `!quote`, a Custom Command with a Discord attachment, and a list.
12. Check that `pnpm dev` takes the Machine over and hands it back.
13. Archive TrashBotAPI on GitHub, and delete the old branch `origin/trashbot-v2`.
14. A commit deletes `scripts/migrate-v1/`, the `migrate-v1` script in `package.json` and the
    `bson` dev dependency (git keeps their history).

Fixes go forward only: there is no reverse migration and no return to v1.
