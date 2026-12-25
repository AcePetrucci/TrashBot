# The build spec

Type: grilling
Status: resolved 2026-12-25
Blocked by: [Migration and cutover](13-migration-and-cutover.md), [Dev workflow](14-dev-workflow.md), [Deploy pipeline and config](15-deploy-and-config.md), [Logs and error reporting](16-logs-and-errors.md), [Project tooling and tests](17-tooling-and-tests.md)

## Question

The map's destination is a build-ready spec. What shape does it take, and where does it live? Decide:

- one document or one per area, and whether it restates the tickets or links them
- where it lives: tracked in the repo (for example `docs/spec/`) or private in `.scratch/specs/`, given that `.scratch/maps/` is public and the data is private
- the build order: the slices a later effort builds. Settled: the data slice (schema, migration, check) comes first, because the migration runs as soon as it exists ([Migration and cutover](13-migration-and-cutover.md)). It also holds `db:migrate`, `db:dump`, `db:copy` and the start-up schema check ([Dev workflow](14-dev-workflow.md))
- Settled: the first slice also lays the project down: the pins, `tsconfig.json`, oxlint, oxfmt, lefthook, `pnpm check` and a `Dockerfile` with no build stage ([Project tooling and tests](17-tooling-and-tests.md))
- what makes it "build-ready": the check that a fresh session can build from it without asking Ace

## Answer

Grilled with Ace, 2026-12-25 (three rounds; every recommendation accepted, one Claude error corrected).

**Verdict:** One private spec, `.scratch/specs/rewrite/spec.md`, states every build rule and links the ticket that holds its reason. It is deleted after the build, so two ADRs and the v2 `README.md` hold what must outlive it. The build runs in 7 slices.

### Shape

- **One document, rules restated, reasons linked.** A builder who rebuilds rules from 12 tickets of discussion misses superseded drafts. The spec owns the *what*; the tickets keep the *why*. When the two differ, the spec wins; when the spec is silent on behaviour, the builder asks Ace.
- **Exact artifacts stay in their tickets and are linked:** the reply, help, list and Slash picker texts ([Bot Command catalogue](11-bot-command-catalogue.md)), the required test list ([Project tooling and tests](17-tooling-and-tests.md)), the placeholder examples and the 2026-12-25 migration counts. A copy would drift.
- **Template:** an adapted `/to-spec`, with no user-story list (the catalogue is the behaviour of a parity rewrite) and with the file paths that tickets decided.

### Location

- **`.scratch/specs/rewrite/`, private (in `.git/info/exclude`), deleted after the build.** Once code exists, the code is the truth; a tracked `docs/spec/` would drift. The spec holds no Quote text, so privacy did not decide this: the lifecycle did. The build tickets from `/to-tickets` go in `.scratch/specs/rewrite/issues/`.
- **What outlives the spec:** [ADR 0002](../../../../docs/adr/0002-dev-takes-production-over.md) (the dev bot takes production over, so the bot never migrates and checks the schema at start) and [ADR 0003](../../../../docs/adr/0003-quote-deletion.md) (a delete keeps the number, except for the newest Quote). The v2 `README.md`, written in slice 7, holds the scripts, the schema-change runbook and the go-live list.
- **No ADR for Fly.io and Turso.** Claude proposed one and missed Ace's earlier "No ADR" in [Choose hosting and database](06-hosting-and-database.md); Ace kept that ruling. That ticket stays in the tracked map, and the choice is visible in `fly.toml`.

### Build order

1. **Base and data:** project base, schema, persistence rules, dump module, `db:migrate`, `db:dump`, `db:restore`, `db:copy`, `scripts/migrate-v1/` with its check and proof test, and `choices.mts`. Then **migration day** (not a slice).
2. **Tracer bullet** (after 1 and migration day): config, start order, Invocation service, logs, alerts, `!quote` end to end, `fly.toml`, the `pnpm dev` wrapper and the copy rules.
3. **Quotes**, 4. **Custom Commands**, 6. **Help and the weekly dump**: each after 2, in parallel.
5. **Lists:** after 3 and 4.
7. **Deploy and go-live:** after all. The go-live is the fast-forward of `master` to `rewrite`.

The branch is `rewrite`, from `master`. Ace deletes the stale 2022 `origin/trashbot-v2` at his next push.

### Build-ready check

- **Coverage audit:** a fresh agent maps every decision in the Answers of tickets 06–17 to a spec rule or link. First run on a copy with one rule removed (the Slash `contexts` rule): the audit flagged it, so its result counts. The two audits checked about 210 and 240 decisions and found 9 gaps and 2 contradictions, all fixed from the tickets.
- **Cold read:** a fresh agent, with only the spec, lists what it would ask Ace per slice. Three reads: about 45 questions, then 2 blocking ones (both contradictions inside the spec, settled from existing rules), then none. Most of the first read's questions were settled from existing rules (synthetic fixtures, `SNAPSHOTS_DIR` so no private path is in the public repo, the copy check before the Slash defer, the list cut on the text only). One was a real flaw: the snapshot has no `findOne` choices, so slice 1 writes a read-only `choices.mts` into a separate `choices.json`, which keeps the hash guard valid.

### Decided with Ace in this sitting

- **`pnpm db:restore <file> --target <prod|copy>`** into an empty target only, with a dump round-trip test. A dump that cannot be restored is not a backup, and the Turso CLI is ruled out.
- **`pnpm dev` restores the earlier state on exit:** it starts the Machine only if the Machine was running before. Otherwise a dev session during the schema runbook would start old code on a new schema.
- **Fly app `trashbot`;** `fly.toml` moves to slice 2, because the wrapper reads the app name from it.
- **Texts the catalogue lacked.** Discord requires a description on every subcommand and option, and [Bot Command catalogue](11-bot-command-catalogue.md) had only some:

  | Where | Text |
  |---|---|
  | `/quote search-by-index` `number` | The Quote Number |
  | `/quote search-by-text` `text` | Words the Quote contains |
  | `/quote add` `text` | What was said |
  | `/quote delete` `number` | The Quote Number to delete |
  | `/command get` `name` | The Custom Command to run |
  | `/command list` | List all Custom Commands |
  | `/command add` | Add a Custom Command |
  | `/command add` `name` | The name, without ! |
  | `/command add` `text` | The reply: text, a link, or ${word} placeholders |
  | `/command delete` | Delete a Custom Command |
  | `/command delete` `name` | The Custom Command to delete |
  | Add Quote, done | The new Quote embed, footer "Added Quote #12" |
  | Dev `BOT_STATUS` (set by `pnpm dev`) | Development Mode |
  | Maintenance reply on a copy | TrashBot is in maintenance. |
- **"No Quotes" means no live Quotes** everywhere: random, search, ratio and the list.
