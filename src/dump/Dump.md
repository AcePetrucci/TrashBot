# Dump

One module serves `pnpm db:dump`, the dump before `pnpm db:migrate --target prod`, `pnpm db:copy`
and the weekly dump to Discord. A dump is plain SQL: each user table's `CREATE` statement from
`sqlite_master`, one `INSERT` per row, then the explicit indexes, views and triggers. It holds
`effect_sql_migrations`, so the start-up schema check passes after a restore.

- **No Turso CLI:** it needs WSL on Windows. The bot's own libSQL client reads every row.
- **Columns come from `PRAGMA table_info`,** not from the row objects, so the column order is the
  table's and no driver detail leaks into the dump.
- **A value the dump cannot write fails the dump.** A backup that drops data silently is worse
  than no backup.
- **Restore splits statements on `;` outside single quotes.** Text keeps its newlines and
  quotes as written; only the comment lines at the top of the file are skipped, so a text line that starts with `--`
  survives.
- **Restore refuses a target with any table.** It never merges into existing data.
- **Restore runs as one `sql.batch`:** libSQL sends it in one round trip and runs it as one
  transaction, so a restore into Turso neither holds a write lock across hundreds of round trips
  nor keeps half a dump.
