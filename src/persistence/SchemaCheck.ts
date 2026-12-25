import { Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { latestMigrationId } from "./migrations.ts";

export class SchemaMismatch extends Schema.TaggedError<SchemaMismatch>()("SchemaMismatch", {
  database: Schema.NullOr(Schema.Int),
  code: Schema.Int,
}) {
  override get message() {
    return `The database's latest migration is ${this.database ?? "none"}, the code's is ${this.code}`;
  }
}

export const databaseMigrationId = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const tables = yield* sql`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'effect_sql_migrations'
  `;

  if (tables.length === 0) {
    return null;
  }

  const rows = yield* sql`SELECT MAX(migration_id) AS id FROM effect_sql_migrations`
    .withoutTransform;
  const [row] = yield* Schema.decodeUnknownEffect(
    Schema.Tuple([Schema.Struct({ id: Schema.NullOr(Schema.Int) })]),
  )(rows);

  return row.id;
});

export const checkSchema = Effect.gen(function* () {
  const database = yield* databaseMigrationId;

  if (database !== latestMigrationId) {
    return yield* new SchemaMismatch({ database, code: latestMigrationId });
  }
});
