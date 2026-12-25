# The build spec

Type: grilling
Status: open
Blocked by: [Migration and cutover](13-migration-and-cutover.md), [Dev workflow](14-dev-workflow.md), [Deploy pipeline and config](15-deploy-and-config.md), [Logs and error reporting](16-logs-and-errors.md), [Project tooling and tests](17-tooling-and-tests.md)

## Question

The map's destination is a build-ready spec. What shape does it take, and where does it live? Decide:

- one document or one per area, and whether it restates the tickets or links them
- where it lives: tracked in the repo (for example `docs/spec/`) or private in `.scratch/specs/`, given that `.scratch/maps/` is public and the data is private
- the build order: the slices a later effort builds. Settled: the data slice (schema, migration, check) comes first, because the migration runs as soon as it exists ([Migration and cutover](13-migration-and-cutover.md)). It also holds `db:migrate`, `db:dump`, `db:copy` and the start-up schema check ([Dev workflow](14-dev-workflow.md))
- Settled: the first slice also lays the project down: the pins, `tsconfig.json`, oxlint, oxfmt, lefthook, `pnpm check` and a `Dockerfile` with no build stage ([Project tooling and tests](17-tooling-and-tests.md))
- what makes it "build-ready": the check that a fresh session can build from it without asking Ace

## Answer
