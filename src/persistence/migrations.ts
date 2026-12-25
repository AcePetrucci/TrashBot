import { LibsqlMigrator } from "@effect/sql-libsql";
import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export const migrations = {
  "0001_create_tables": Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    yield* sql`
      CREATE TABLE quotes (
        id          INTEGER PRIMARY KEY,
        server_id   TEXT NOT NULL,
        number      INTEGER NOT NULL,
        author_id   TEXT NOT NULL,
        text        TEXT NOT NULL,
        created_at  TEXT NOT NULL,
        deleted_at  TEXT,
        UNIQUE (server_id, number)
      )
    `;
    yield* sql`
      CREATE TABLE custom_commands (
        id          INTEGER PRIMARY KEY,
        server_id   TEXT NOT NULL,
        name        TEXT NOT NULL,
        name_key    TEXT NOT NULL,
        creator_id  TEXT NOT NULL,
        text        TEXT NOT NULL,
        created_at  TEXT NOT NULL,
        UNIQUE (server_id, name_key)
      )
    `;
  }),
};

export const latestMigrationId = Math.max(
  ...Object.keys(migrations).map((key) => Number(key.split("_")[0])),
);

export const migrate = LibsqlMigrator.run({ loader: LibsqlMigrator.fromRecord(migrations) });
