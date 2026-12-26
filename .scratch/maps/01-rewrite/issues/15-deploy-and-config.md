# Deploy pipeline and config

Type: grilling
Status: resolved 2026-12-25
Blocked by: —

## Question

How does a `git push` become a running bot on Fly.io, and where does its config live? Settled: Slash commands register on every start ([Choose the Discord layer](07-discord-layer.md)), so the deploy has no registration step. Decide:

- the pipeline: GitHub Actions with `flyctl deploy`, or another trigger. Which branch deploys, and what must pass first (type check, tests)
- the secrets: the Discord token, the Turso URL and a production Turso token, separate from the dev token. Fly secrets in production, nothing in the repo. The local `.env` is settled ([Dev workflow](14-dev-workflow.md))
- the config shape: the status text (default `!trash for help`, [Bot Command catalogue](11-bot-command-catalogue.md)), the backup channel ID, `OWNER_ID`, the database choice (production or copy), and anything else that differs between dev and production. How the bot validates it on start
- what Fly does with a Machine whose bot refuses to start, for example on a schema mismatch (the restart policy, [Dev workflow](14-dev-workflow.md))
- where the weekly SQL dump runs: inside the bot process on a schedule, or as a separate scheduled job ([Choose hosting and database](06-hosting-and-database.md)). Settled: a bot on a copy never runs it

## Answer

**Verdict:** A push to `master` runs the checks and then `flyctl deploy --local-only` from GitHub Actions (the runner's Docker builds the image; see "One workflow"). The deploy token sits in a GitHub Environment that only `master` can use. Secrets live in Fly. Plain config lives in `fly.toml`, with no mode flag. The bot refuses bad config or a wrong schema with a non-zero exit, and Fly gives up after 10 retries. The weekly dump runs inside the bot. The first deploy is the go-live. Grilled with Ace, 2026-12-25.

### Facts checked 2026-12-25

Fly (docs and flyctl source):

- **Restart policy:** Machines that `fly deploy` creates use `on-failure` with 10 retries in a 5-minute window, and then stay stopped. Only a non-zero exit restarts. Set it in `fly.toml` with `[[restart]] policy`, `retries`. https://docs.fly.io/machines/guides-examples/machine-restart-policy
- **A deploy updates a stopped Machine and leaves it stopped** (`shouldSkipLaunch` in `internal/command/deploy/machines_launchinput.go`; no flag forces a start). The next `fly machine start` runs the new release.
- **The first `fly deploy` creates and starts the Machine.** It has no `--no-start`. A process group without services gets one Machine. https://docs.fly.io/apps/app-availability
- **Rolling deploys update the one Machine in place** (same ID). Smoke checks are on by default, so a crash loop fails the deploy. Top-level `[checks]` exist without a service; whether they gate a deploy is unconfirmed.
- **`fly secrets set` leaves a stopped Machine stopped;** `--stage` saves secrets without touching any Machine. https://docs.fly.io/flyctl/secrets-set
- **CI:** `superfly/flyctl-actions/setup-flyctl@master`, env `FLY_API_TOKEN`. `fly tokens create deploy` is scoped to one app, default expiry 20 years. Remote builds (Depot) are the default and are not billed. https://docs.fly.io/launch/continuous-deployment-with-github-actions
- **Scheduled Machines** run on a fuzzy `hourly|daily|weekly|monthly` cycle and cannot be started by hand. https://docs.fly.io/machines/run
- **Cost cliff:** above $5 a month, the whole month is billed at standard rates from the first cent. One 256 MB Machine (about $2.19) stays under it. https://docs.fly.io/about/free-plan

Effect 4.2.2 (published tarball, `src/`):

- **`Config` reports the first error only** (`ConfigError` wraps one cause; `Config.all` stops at the first failure). Constructors are PascalCase: `Config.String`, `Config.Redacted`, `Config.schema`, `Config.withDefault`. The default provider reads `process.env` once, and an empty string counts as missing.
- **`Schedule.cron(expr, tz?)` uses the host's zone when `tz` is absent,** fires at wall-clock times, and does not run missed fires after a restart (`src/Schedule.ts`, `src/Cron.ts`).
- **`NodeRuntime.runMain` logs the failure cause and exits 1;** an error can carry its own code through `Runtime.errorExitCode`. SIGINT and SIGTERM interrupt the main fiber (exit 130).

### Pipeline

- **One workflow.** A `check` job runs on every push to every branch. An `image` job builds the `Dockerfile` on every push and checks its Node. A `deploy` job has `needs: [check, image]`, runs only on `master` (and on `workflow_dispatch`), and runs `flyctl deploy --local-only`: the runner's Docker builds the image. Since 2026-12-25, because Fly's Depot builder refused every build for this account with a 422 and no reason, while every account, CLI and network check passed. A red check blocks the deploy. [Project tooling and tests](17-tooling-and-tests.md) decides what `check` runs.
- **Only the rewrite branch has the workflow file,** so a push to v1's `master` before the replacement deploys nothing.
- **No schema check in CI.** CI holds no database token. The bot checks the schema at start.
- **Our own multi-stage `Dockerfile`** pins the Node version and uses pnpm. Fly's generator targets frameworks. [Project tooling and tests](17-tooling-and-tests.md) decides how TypeScript runs inside it.

### Secrets

- **Fly secrets:** `DISCORD_TOKEN` (the one Discord application, shared with dev), `DATABASE_URL`, and a production `DATABASE_AUTH_TOKEN`, made in the Turso dashboard and separate from the dev token.
- **GitHub:** `FLY_API_TOKEN` only, a deploy token for this app with the default expiry. It is stored in a GitHub Environment `production` whose deployment-branch rule allows `master` only, and the `deploy` job declares `environment: production`. A deploy token is as sensitive as the runtime secrets, because deployed code can read them. Fork PRs never get secrets. If the token leaks: `fly tokens revoke`.
- **The repo holds no secrets.** The local `.env` is settled in [Dev workflow](14-dev-workflow.md).

### Config

- **Plain values in `fly.toml [env]`:** `OWNER_ID`, `BACKUP_CHANNEL_ID`, `BOT_STATUS` (default `!trash for help`).
- **No mode flag** (no `MODE`, `DEV` or `NODE_ENV` switch). Each difference has one source:
  - **Copy or production comes from the `DATABASE_URL` scheme.** `file:` is a copy: the bot answers only `OWNER_ID` and never runs the weekly dump. `libsql://` is production. Any other scheme is refused. A "copy" label therefore can never point at production.
  - **The dev presence comes from `BOT_STATUS`,** which the `pnpm dev` wrapper sets to a dev-mode text. The bot does not know it is in dev.
- **Start order:** read the whole config, then the schema check, then the gateway. Each failure logs and exits non-zero before the bot touches Discord. Effect's `Config` names only the first bad key; accepted, no hand-rolled aggregator. Secrets are `Config.Redacted`, so they print as `<redacted>`.

### A bot that refuses to start

- **`fly.toml` states `[[restart]] policy = "on-failure"`, `retries = 10`,** Fly's default written down. A refusal (bad config, schema mismatch) exits non-zero: Fly retries it 10 times, then leaves the Machine stopped. The waste is ten fast starts, none of which reach Discord. A transient failure at start (Turso unreachable) gets its retries.
- **Rejected:** `always` (nobody confirmed it respects `fly machine stop`) and exit code 0 for refusals (it stops the loop but logs a failure as a success).
- **No `[checks]`:** the bot has no port, and smoke checks already fail a deploy that crash-loops.
- **The cost cliff:** never add a second Machine. One stays under the $5 allowance.

### Schema changes in production

One sequence for every schema change, additive or not, because the running old bot never checks the schema again after it starts:

1. `pnpm prod:stop`
2. `pnpm db:migrate --target prod` (it dumps first)
3. push to `master` and wait for a green deploy (it leaves the stopped Machine stopped)
4. `pnpm prod:start`

The cost is a few minutes of downtime per schema change. An "additive only" rule was rejected: it needs a judgement each time. [The build spec](18-build-spec.md) writes this down as the schema-change runbook.

### The weekly dump

- **Inside the bot process,** on `Schedule.cron` with the zone named `UTC` (for example Monday 06:00 UTC).
- **Catch-up at start:** the bot reads the last message in the backup channel. When it is older than the last Monday 06:00 UTC, the bot dumps at once (Ace, 2026-12-25; the first rule, "older than 7 days", missed a start seconds after a missed run). The channel is the record, so the bot keeps no state for it. This covers a week where production was down at the cron time. The bot needs Read Message History in that channel.
- **Rejected: a Fly scheduled Machine.** It needs a second entry point, a second copy of the secrets, and a second thing to stop during dev, all for one dump a week. It also cannot be started by hand.
- **A bot on a copy never dumps** ([Dev workflow](14-dev-workflow.md)). A dev bot on the production database dumps as production does.

### The go-live

- **The first deploy is the go-live.** The first `fly deploy` starts the Machine, and `master` deploys on push, so the go-live is the merge of the rewrite into `master`. It replaces the separate `fly machine start` of [Migration and cutover](13-migration-and-cutover.md); Ace still picks the day.
- **Before that day:** `fly apps create`, then `fly secrets set --stage` for the three secrets, and the `production` environment with `FLY_API_TOKEN` on GitHub. The first deploy then starts with everything in place. v1 is already offline, so nothing competes with the new bot.

`GLOSSARY.md` is unchanged: no new domain term. No ADR: each choice is cheap to reverse.

### Consequences for other tickets

- [Logs and error reporting](16-logs-and-errors.md): a refusal is ten fast restarts and then a stopped Machine, so the alert must survive the process (Fly's log stream, or a post before exit). A failed deploy is a red GitHub Actions run. A failed weekly dump and a failed catch-up need a report.
- [Project tooling and tests](17-tooling-and-tests.md): what the `check` job runs; the Node version that the `Dockerfile` pins; tests for the `DATABASE_URL` scheme rule and the dump catch-up.
- [The build spec](18-build-spec.md): the schema-change runbook, the pre-go-live setup list, and the workflow and `fly.toml` belong to a deploy slice.
