# Operations

How TrashBot runs in production, and how to change it safely. Setup is in the
[README](../README.md).

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Needs flyctl, logged in. Stops the production Machine, waits for `stopped`, runs the bot in watch mode with the status "Development Mode", and on Ctrl+C starts the Machine again if it was running before. A stopped Machine stays stopped; a Machine between states is a refusal. With no app or no Machine it skips both steps. |
| `pnpm dev --db copy` | The same against `<SNAPSHOTS_DIR>/trashbot-copy.db`. On a copy the bot answers only `OWNER_ID`, never dumps, and alerts only log. |
| `pnpm prod:stop`, `pnpm prod:start` | Stop or start the production Machine by hand. Both need flyctl. |
| `pnpm db:migrate --target <prod\|copy>` | Runs the migrations. On `prod` it writes a dump first and stops when the dump fails. |
| `pnpm db:dump` | Writes `<SNAPSHOTS_DIR>/trashbot-<timestamp>.sql` from production. |
| `pnpm db:restore <file> --target <prod\|copy>` | Writes a dump into an empty target only. `copy` recreates the copy file first; for `prod`, empty the database in the Turso dashboard first. |
| `pnpm db:copy` | Writes `<SNAPSHOTS_DIR>/trashbot-copy.db` from production, over the last copy. |
| `pnpm check` | Type check, lint, format check and tests: the gate, here and in CI. |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` | The four parts of `pnpm check`. |
| `pnpm format` | Formats every file with oxfmt. |
| `pnpm start` | Runs the bot once, without the takeover or watch mode (Fly runs `node src/main.ts`). |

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
  A config refusal cannot alert, because the alert needs the config it failed to read: it shows
  in `fly logs` only.
- **The last error line of a crash** comes from `NodeRuntime.runMain` in Effect's default
  format, not logfmt. Every line before it is logfmt.
- **An unknown Slash command** (a stale registration, for example) gets no answer, so Discord
  shows "The application did not respond". The registration on every start makes it rare.

## Deploy

A push to any branch runs `pnpm check` in GitHub Actions, and the job `image` builds the
`Dockerfile` and checks that the image runs the pinned Node and holds no second Node; if it
finds one after an upgrade of Node or pnpm, set `runtimeOnFail` in the `Dockerfile`'s install.
A push to `master` (or a manual run on `master`) then runs
`flyctl deploy --local-only --ha=false`: the runner's Docker builds the image, so no Fly builder
takes part. Fly's Depot builder refused every build for this account (2026-12-25).

The deploy token `FLY_API_TOKEN` lives in the GitHub Environment `production`, limited to
`master`. It can deploy only the app `trashbot`, and it expires on 2046-12-21: flyctl's
default of 20 years, the longest it offers. A token that leaks can ship code that reads every
runtime secret, so revoke it at once with `fly tokens revoke <id>` (`fly tokens list -a
trashbot` shows the ids), then create a new one with
`fly tokens create deploy -a trashbot -n github-actions` and pipe it into
`gh secret set FLY_API_TOKEN --env production`. CI holds no database token. Dumps never go to
GitHub.

The secrets `DISCORD_TOKEN`, `DATABASE_URL` and `DATABASE_AUTH_TOKEN` live in Fly. Fly's
`DATABASE_AUTH_TOKEN` is its own Turso token, with no copy on the PC: to rotate it, create a new
token in the Turso dashboard, `fly secrets import` it, and revoke the old one. The plain config
`OWNER_ID`, `BACKUP_CHANNEL_ID`, `ALERT_CHANNEL_ID` and `BOT_STATUS` lives in `fly.toml [env]`.

A deploy updates a stopped Machine and leaves it stopped; so does `fly secrets set`.

## Schema-change runbook

For every schema change:

0. Try it on a copy: `pnpm db:copy`, `pnpm db:migrate --target copy`, `pnpm dev --db copy`. Go on
   only when it works.
1. `pnpm prod:stop`
2. `pnpm db:migrate --target prod` (it dumps first)
3. Push to `master` and wait for a green deploy (the Machine stays stopped)
4. `pnpm prod:start`

Before each schema change, run `pnpm outdated` and read Node's security releases. Upgrades go by
hand, one group per commit: `effect`, the `@effect/*` packages of the same version
(`@effect/platform-node`, `@effect/sql-libsql`, `@effect/vitest`) and `dfx` together; Node in
`package.json` and the `Dockerfile` together; pnpm in `packageManager` and the `Dockerfile`
together. `@effect/tsgo` pins the TypeScript and oxlint versions in its readme.

## Backups

The weekly dump in the backup channel, plus `pnpm db:dump` before every migration. Restore with
`pnpm db:restore <file> --target <prod|copy>` into an empty target. A dump holds the schema,
every row and `effect_sql_migrations`, so the schema check passes after a restore. Turso's
point-in-time restore is not part of the plan.

Fixes go forward only: there is no reverse migration.
