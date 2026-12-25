import { assert, describe, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";
import { SqlClient } from "effect/sql";
import * as Database from "./Database.ts";
import { latestMigrationId } from "./migrations.ts";
import { checkSchema } from "./SchemaCheck.ts";

const empty = Database.layer({ url: Redacted.make(":memory:") });

describe("checkSchema", () => {
  it.effect("passes when the database is at the code's latest migration", () =>
    checkSchema.pipe(Effect.provide(Database.layerMemory)),
  );

  it.effect("refuses a database with no migrations table", () =>
    Effect.gen(function* () {
      const refused = yield* checkSchema.pipe(Effect.flip);

      assert.strictEqual(refused._tag, "SchemaMismatch");
      assert.isTrue(refused._tag === "SchemaMismatch" && refused.database === null);
    }).pipe(Effect.provide(empty)),
  );

  it.effect("refuses a database ahead of the code", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* sql`INSERT INTO effect_sql_migrations (migration_id, name) VALUES (${latestMigrationId + 1}, 'future')`;

      const refused = yield* checkSchema.pipe(Effect.flip);
      assert.isTrue(
        refused._tag === "SchemaMismatch" && refused.database === latestMigrationId + 1,
      );
    }).pipe(Effect.provide(Database.layerMemory)),
  );

  it.effect("refuses a database behind the code", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* sql`CREATE TABLE effect_sql_migrations (migration_id integer PRIMARY KEY NOT NULL, created_at datetime NOT NULL DEFAULT current_timestamp, name VARCHAR(255) NOT NULL)`;
      yield* sql`INSERT INTO effect_sql_migrations (migration_id, name) VALUES (${latestMigrationId - 1}, 'past')`;

      const refused = yield* checkSchema.pipe(Effect.flip);
      assert.isTrue(
        refused._tag === "SchemaMismatch" && refused.database === latestMigrationId - 1,
      );
    }).pipe(Effect.provide(empty)),
  );
});
