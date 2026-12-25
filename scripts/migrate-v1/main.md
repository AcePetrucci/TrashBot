# migrate-v1

`pnpm migrate-v1 <snapshot folder> --target <copy|prod>` moves v1's data from an Atlas snapshot
into an empty v2 database and then checks it. It reads only the snapshot folder: `quotes.json`
and `commands.json` (canonical Extended JSON, read with `bson`), and `choices.json`, which
`choices.mts` beside the export script writes from v1's own `findOne` on the Atlas primary.

- **The hash guard** stops a snapshot whose `quotes.json` or `commands.json` differs from the
  2026-12-25 export: a different hash means something wrote to Atlas.
- **The check compares the target with the v1 source fields,** not with the mapping's output,
  so a mapping that swaps two fields fails it. It also compares the per-Server counts, taken from
  the source.
- **`migrate.test.ts` is the proof:** on a synthetic fixture, one changed field, one removed row
  or one added row must each turn the check red.
- **Inserts run as one `sql.batch`,** one round trip and one transaction on Turso.
- `--target copy` deletes and recreates `<SNAPSHOTS_DIR>/trashbot-copy.db`, so dry runs leave no
  files behind. A target with rows in `quotes` or `custom_commands` is refused.
- A commit after the go-live deletes this folder; git keeps its history.
