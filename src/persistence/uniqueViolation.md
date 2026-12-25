# uniqueViolation

Effect 4.2.2's `classifySqliteError` reads only the error's `code`. `@libsql/client` 0.18.0 sets
`code` to `SQLITE_CONSTRAINT` and puts `SQLITE_CONSTRAINT_UNIQUE` in `extendedCode`, so a unique
index violation arrives as a `ConstraintError` reason, not a `UniqueViolation`. The predicate
accepts both forms: `UniqueViolation` for a later Effect that reads `extendedCode`, and a
`ConstraintError` whose message is SQLite's `UNIQUE constraint failed`.
