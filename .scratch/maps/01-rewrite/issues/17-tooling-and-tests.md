# Project tooling and tests

Type: grilling
Status: resolved 2026-12-25
Blocked by: —

## Question

What does the project stand on, and how is it tested? Decide:

- the Node version (and how Fly and Ace's PC are kept on it), pnpm, the `tsconfig` options, and lint and format
- the test runner (for example `@effect/vitest`) and how the tests get their layers: a test Invocation service, and persistence on an in-memory or file libSQL
- the watcher that the `pnpm dev` wrapper runs the bot under ([Dev workflow](14-dev-workflow.md))
- what the tests must cover: the Prefix parse rules and the parameter rule of [Bot Command catalogue](11-bot-command-catalogue.md) as table tests, the Quote Number and delete rules of [Data model](08-data-model.md), the migration check, and the start-up schema check and the owner-only rule on a copy ([Dev workflow](14-dev-workflow.md))
- the tests that [Logs and error reporting](16-logs-and-errors.md) asks for: the alert dedupe, the READY deadline, the pre-flight checks, the copy rule for alerts, and the sentinel test for user text in logs
- what runs before a commit and what runs in CI

## Answer

Resolved with Ace, 2026-12-25 (grilling, two rounds; every recommendation accepted).

**Verdict:** Node 26 runs the TypeScript source directly, with no build step, in dev and on Fly. TypeScript 7 only type-checks. oxlint and oxfmt lint and format, and `@effect/tsgo` adds Effect's diagnostics to the type check and the lint. Tests run on `@effect/vitest` against a real in-memory libSQL database and a test Invocation layer. One script, `pnpm check`, is the gate locally and in CI. Every version is exact and upgrades by hand.

### Facts found (2026-12-25)

- **Node:** 26 is Active LTS since 2026-10-28 (26.15.1 on 2026-12-17); 24 is in maintenance since 2026-10-20, end of life 2028-04-30 (https://github.com/nodejs/Release `schedule.json`, https://nodejs.org/dist/index.json). Ace's PC has Node 24.13.0 through nvm-windows, and pnpm 12.18.0.
- **Type stripping is stable** since v25.2.0 and v24.12.0; Node 26.0.0 removed `--experimental-transform-types` (`doc/api/typescript.md` at v26.15.1). Node reads no `tsconfig`, accepts erasable syntax only, and needs `.ts` in relative imports.
- **Corepack still ships with Node 26** (updated to 0.36.0 in `CHANGELOG_V26.md`); only its documentation page was removed. We do not use it.
- **pnpm 12** (12.30.1 latest): `packageManager: "pnpm@x"` makes pnpm switch to that version. `devEngines.runtime` with `onFail: "download"` installs the named Node, records its version and checksum in the lockfile, and runs scripts with it; since 12.0.0-rc.2 a bare `node` inside the project follows the pin too (`globalShims`; skip once with `PNPM_SHIM_BYPASS=1`). `runtimeOnFail` overrides `onFail` (pnpm.io `docs/package_json.md`).
- **TypeScript 7.1.2** is the npm `latest`. `@effect/language-service` says to use `@effect/tsgo` on TypeScript 7 and later. `@effect/tsgo` 0.80.0 supports TypeScript 7.1.2, oxlint 1.98–1.99 and `oxlint-tsgolint` 7.1.2000. `effect-tsgo tsc …` and `effect-tsgo oxlint --type-aware` run the patched tools without writing into `node_modules`, so they suit pnpm's store (npm readme).
- **`@effect/vitest` 4.2.2** peers `effect ^4.2.2` and `vitest >=5.0.0 <6.0.0`; Vitest 5.1.2 needs Node `^22.12.0 || ^24.0.0 || >=26.0.0`.
- **In-memory libSQL is one connection.** `@libsql/client` 0.18.0 caps `:memory:` at one connection, because a second connection is a second, empty database. An open transaction holds it, and other use fails with `TRANSACTION_ACTIVE` (`lib-esm/sqlite3.js`). `@effect/sql-libsql` 4.2.2 puts every local statement and transaction behind a `Semaphore` of 1, and remote (`http`, `ws`) not (`src/LibsqlClient.ts:333`). So the tests run each write alone, and they cannot show a race on Turso. Race safety comes from the SQL itself: one `INSERT … SELECT` statement and `UNIQUE (server_id, number)` ([Data model](08-data-model.md)).
- Versions then: oxlint 1.99.0, oxfmt 0.84.0, lefthook 2.3.3, `effect` 4.2.2, `@libsql/client` 0.18.0.

### Runtime

- **Node 26.15.1, exact,** in `package.json` `devEngines.runtime` (`onFail: "download"`). pnpm runs every script with it on Ace's PC and in CI. The `Dockerfile` uses `node:26.15.1-slim`. nvm-windows stays for other repos. An upgrade changes both files in one commit.
- **pnpm 12.30.1** in `packageManager`. CI uses `pnpm/action-setup`, which reads it; the `Dockerfile` installs the same version.
- **No build step.** Fly runs `node src/main.ts`. The `pnpm dev` wrapper runs `node --watch-path=src src/main.ts` as its child, with the wrapper's environment, so no `tsx` or `nodemon`. On Windows, plain `--watch` restarted on a false change in `node_modules`, and `--watch-path` with `--env-file` watched the whole repo (2026-12-25). Type stripping keeps lines and columns, so stack traces and error refs point at the source without source maps.
- **Build check:** the CI job `image` checks on every push how `pnpm install --prod --frozen-lockfile` treats `devEngines.runtime` inside the image, where Node is already present: it fails if the image holds a second Node. Set `runtimeOnFail` there if it does.

### Type check

- **TypeScript 7.1.2 type-checks only:** `effect-tsgo tsc --noEmit -p tsconfig.json`, so Effect's diagnostics (`outdatedApi`, floating Effects) fail the check. The editor uses `@effect/tsgo` as its language service.
- **`tsconfig`:** `noEmit`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`; `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`. No `enum`, namespaces, parameter properties or `paths` aliases.

### Lint and format

- **oxlint, type-aware,** through `effect-tsgo oxlint --type-aware` with `oxlint-tsgolint`, so the Effect rules apply. Rejected: ESLint 10 with typescript-eslint (slower, and it must follow TypeScript 7's new API); Biome (fewer type-aware rules, no Effect rules).
- **oxfmt** with the default config. A pre-1.0 formatter bug shows as a diff, and a move to Prettier is one reformat commit.

### Tests

- **`@effect/vitest` 4.2.2 on Vitest 5.1.2,** exact. `@effect/vitest` joins the Effect group that upgrades together. Tests use `it.effect` and `layer(...)`.
- **Time runs on `TestClock`,** never on fake timers or real sleeps: the 2-minute READY deadline, the 1-hour alert dedupe, the 7-day dump catch-up and the weekly `Schedule.cron`.
- **Placement:** `foo.test.ts` next to `foo.ts`.
- **Persistence:** the real persistence service on a new `:memory:` libSQL database for each test, built by the real migrations. The Quote Number and delete rules live in SQL, so a mock would test nothing of them.
- **Discord:** a test Invocation layer feeds Invocations in and records the replies, so no test touches dfx or a gateway ([ADR 0001](../../../../docs/adr/0001-dfx-for-discord.md)). The dfx → Invocation mapping gets a table test on saved payload fixtures.

### Required coverage

1. Prefix parse rules and the parameter rule ([Bot Command catalogue](11-bot-command-catalogue.md)), as table tests.
2. Quote Number and delete rules, and Custom Command name matching ([Data model](08-data-model.md)).
3. The migration check and its proof test: one changed field at a time must fail ([Migration and cutover](13-migration-and-cutover.md)).
4. The start-up schema check, the `DATABASE_URL` scheme rule, and the owner-only rule on a copy ([Dev workflow](14-dev-workflow.md), [Deploy pipeline and config](15-deploy-and-config.md)).
5. The dump catch-up ([Deploy pipeline and config](15-deploy-and-config.md)).
6. Alert dedupe, the READY deadline, the pre-flight checks, the copy rule for alerts, and the sentinel test for user text in logs ([Logs and error reporting](16-logs-and-errors.md)).
7. The dfx → Invocation mapping.

Not required: tests against live Discord or live Turso, a coverage threshold, tests of the `pnpm dev` wrapper's Fly calls. A coverage percentage measures lines, not these rules; a wrapper failure shows at Ace's terminal.

### Gates

- **`pnpm check`** runs the type check, lint, format check and tests. CI's `check` job runs exactly `pnpm check` ([Deploy pipeline and config](15-deploy-and-config.md)).
- **lefthook pre-commit** runs only oxfmt and oxlint on the staged files. No type check and no tests in the hook.

### Upgrades

- **By hand, no update bot.** One group per commit: the Effect group with `@effect/vitest` and dfx; or Node in `package.json` and the `Dockerfile`. Before each go-live and each schema change, a session runs `pnpm outdated` and looks at Node's security releases. Rejected: Dependabot, because a green CI on an `@stability unstable` Effect minor does not prove the bot works, and its PRs need triage on a public repo.

`GLOSSARY.md` is unchanged: tooling has no domain terms. No ADR: each choice is cheap to reverse.

### Consequences for other tickets

- [The build spec](18-build-spec.md): the first slice also lays the project down: `package.json` with the pins, `tsconfig.json`, oxlint and oxfmt config, lefthook, `pnpm check`, and the `Dockerfile` with no build stage. The persistence test layer and the test Invocation layer are part of the slices that own those services.
