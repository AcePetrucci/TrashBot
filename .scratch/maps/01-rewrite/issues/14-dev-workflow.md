# Dev workflow

Type: grilling
Status: resolved 2026-12-25
Blocked by: —

## Question

How does Ace develop the bot on his PC? Settled: dev uses the same Discord application and the production database ([Choose hosting and database](06-hosting-and-database.md)), Slash commands register on every start ([Choose the Discord layer](07-discord-layer.md)), and schema changes run on a copy first. Before the go-live no production bot runs, so the takeover starts at the go-live ([Migration and cutover](13-migration-and-cutover.md)). Decide:

- the takeover and the hand-back: the one command from Ace's PC that stops production and starts the local bot (`fly machine stop`), and the one that hands back (`fly machine start`). What happens when Ace forgets the hand-back
- whether dev mode needs a guard. v1 answered only the `ME` user and showed everyone else a picture. The rewrite has no such rule yet
- how the schema is created and changed: Effect's SQL migrator on every start, or a separate script. How a change is tried on a copy before it reaches production
- how `pnpm db:dump` fits in, and where the local `.env` keeps its secrets

## Answer

**Verdict:** `pnpm dev` takes production over and hands it back by itself. The bot never migrates. A separate script does, always after a dump, and the bot refuses to start on a schema that does not match its code. On a copy of the database, the bot answers only Ace. Grilled with Ace, 2026-12-25.

### Facts checked 2026-12-25

- **Effect v4.2.2 ships a migrator:** `effect/sql/Migrator`, and `@effect/sql-libsql/LibsqlMigrator` (`run`, `layer`, `fromFileSystem`). It records applied ids in `effect_sql_migrations`, runs the pending ones in one transaction, and fails a concurrent run with `MigrationError` kind `Locked`. Source: the published 4.2.2 tarballs, `src/sql/Migrator.ts`.
- **The migrator is silent when the database is ahead of the code.** It skips every migration with an id at or below the latest recorded id, and raises no error for recorded ids that the code lacks. So old code on a new schema starts without a complaint unless the bot checks.
- **v1's dev mode** (`DEV=true`) answered only the `ME` user, showed everyone else a Pinterest picture, set the presence to "Development Mode", and registered Slash commands on start (`src/bot/events/messageCreate/messageCreate.ts` and `src/bot/events/ready/ready.ts` on `master`).
- **Re-registering on every restart is safe:** a bulk overwrite counts only commands that do not exist yet against Discord's limit of 200 creates per day. Recalled, not re-read; confirm during the build.

### Takeover and hand-back

- **`pnpm dev` does both.** It is a small wrapper process. It stops the production Machine, waits until Fly reports it `stopped`, runs the bot in watch mode as a child process, and starts the Machine again when Ace presses Ctrl+C.
- **The wrapper sits outside the watched process,** so a reload never stops or starts production.
- **Never two bots:** the wrapper does not start the local bot until the Machine is `stopped`.
- **Before the go-live** there is no Machine. The wrapper skips both steps and logs one line.
- **A forgotten hand-back** happens only when the wrapper gets no chance to clean up: a crash, a closed terminal, a reboot. Production then stays down until Ace runs `pnpm prod:start`. Accepted (Ace).
- **`pnpm prod:stop` and `pnpm prod:start`** stay as manual fallbacks.

### Who the local bot answers

- **On the production database: everyone,** with no v1 `ME` guard. Members' writes are kept, which is why dev uses the production database ([Choose hosting and database](06-hosting-and-database.md)).
- **On a copy: only `OWNER_ID`.** A copy throws away members' writes. Everyone else gets one short "TrashBot is in maintenance" reply, ephemeral for Slash. v1's Pinterest picture is dropped, because its link can expire.
- **The presence shows dev mode** in both cases.
- **Derived rule:** a bot on a copy never runs the weekly dump. A bot on the production database runs it as production does.

### Schema changes

- **The bot never migrates.** A migrator on start would apply an untried migration to production through `pnpm dev`, which breaks the copy-first rule.
- **`pnpm db:migrate --target <prod|copy>`** is a separate script that calls `LibsqlMigrator.run`. It always names its target.
- **Start-up check:** the bot compares the latest migration id in the database with the latest id in the code, and refuses to start when they differ. The migrator is silent when the database is ahead, so this check is the only guard against old code on a new schema, for example a hand-back before a deploy finishes.
- **A trial on a copy:** `pnpm db:copy` writes a local libSQL file from production. Then `pnpm db:migrate --target copy` and `pnpm dev --db copy`. When the change works, migrate production. No Turso CLI, so no WSL.

### Dumps

- **A production migration dumps first:** `pnpm db:migrate --target prod` runs the dump and stops when the dump fails. The rule "dump before every migration" no longer depends on memory.
- **One dump module** serves `pnpm db:dump`, the production migration, `pnpm db:copy` and the weekly dump to Discord. It writes `D:/Ace/Work/Personal/Discord/snapshots/trashbot-<timestamp>.sql`, outside both repos.

### Local secrets

- **`.env` at the repo root, ignored by git.** A tracked `.env.example` lists the names only: `DISCORD_TOKEN`, `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `OWNER_ID`. Node loads it with `--env-file`, and Effect `Config` reads the values.
- **A dev Turso token,** created in the dashboard and separate from the one Fly uses, so either can be revoked alone.
- **The Fly login stays in flyctl's own store** (`fly auth login`), not in `.env`.

### Consequences for other tickets

- [Deploy pipeline and config](15-deploy-and-config.md): what Fly does with a Machine whose bot refuses to start (the restart policy); the production Turso token; `OWNER_ID` and the database choice in the config shape; a bot on a copy never runs the weekly dump.
- [Logs and error reporting](16-logs-and-errors.md): how the bot reports a start-up refusal on a schema mismatch, and how the wrapper reports a failed hand-back.
- [Project tooling and tests](17-tooling-and-tests.md): the watcher under the `pnpm dev` wrapper, and tests for the start-up check and the owner-only rule on a copy.
- [The build spec](18-build-spec.md): `db:migrate`, `db:dump`, `db:copy` and the start-up check belong to the data slice.
