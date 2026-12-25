import { NodeServices } from "@effect/platform-node";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Redacted } from "effect";
import { SqlClient, type SqlError } from "effect/sql";
import { join } from "node:path";
import * as Database from "../../src/persistence/Database.ts";
import { check, sourceCounts } from "./check.ts";
import { migrateV1 } from "./migrate.ts";
import { checkHashes, readSnapshot } from "./source.ts";

const fixture = join(import.meta.dirname, "fixture");
const migratedAt = "2026-12-26T10:00:00.000Z";
const A = "900000000000000001";
const B = "900000000000000002";

const target = Layer.mergeAll(
  Database.layer({ url: Redacted.make(":memory:") }),
  NodeServices.layer,
);

const migrated = Effect.gen(function* () {
  const snapshot = yield* readSnapshot(fixture);
  const compared = yield* migrateV1(snapshot, migratedAt);

  return { snapshot, compared };
});

const redAfter = (
  change: (sql: SqlClient.SqlClient) => Effect.Effect<unknown, SqlError.SqlError>,
) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const { snapshot } = yield* migrated;
    yield* change(sql);

    const result = yield* check(snapshot, migratedAt);
    assert.isAbove(result.problems.length, 0);
  }).pipe(Effect.provide(target));

describe("migrate-v1", () => {
  it.effect("migrates the fixture and checks green, row by row", () =>
    Effect.gen(function* () {
      const { compared } = yield* migrated;
      const sql = yield* SqlClient.SqlClient;
      const kept = yield* sql<{
        readonly text: string;
      }>`SELECT text FROM custom_commands WHERE name = 'dup'`;

      assert.strictEqual(compared, 10);
      assert.deepStrictEqual(
        kept.map((row) => row.text),
        ["newer text"],
      );
    }).pipe(Effect.provide(target)),
  );

  it.effect("stops on a snapshot whose hashes differ from 2026-12-25", () =>
    Effect.gen(function* () {
      const refused = yield* checkHashes(fixture).pipe(Effect.flip);

      assert.strictEqual(refused._tag, "HashMismatch");
    }).pipe(Effect.provide(target)),
  );

  it.effect("counts per Server from the source", () =>
    Effect.gen(function* () {
      const snapshot = yield* readSnapshot(fixture);
      const counts = sourceCounts(snapshot);

      assert.deepStrictEqual(counts.get(A), { quotes: 3, deletedQuotes: 1, customCommands: 3 });
      assert.deepStrictEqual(counts.get(B), { quotes: 2, deletedQuotes: 1, customCommands: 2 });
    }).pipe(Effect.provide(target)),
  );

  it.effect("refuses a target that has rows", () =>
    Effect.gen(function* () {
      const { snapshot } = yield* migrated;
      const refused = yield* migrateV1(snapshot, migratedAt).pipe(Effect.flip);

      assert.strictEqual(refused._tag, "TargetNotEmpty");
    }).pipe(Effect.provide(target)),
  );

  it.effect("refuses a duplicate group without a choice", () =>
    Effect.gen(function* () {
      const snapshot = yield* readSnapshot(fixture);
      const refused = yield* migrateV1({ ...snapshot, choices: { choices: [] } }, migratedAt).pipe(
        Effect.flip,
      );

      assert.strictEqual(refused._tag, "MissingChoice");
    }).pipe(Effect.provide(target)),
  );

  describe("proof: the check goes red on one changed field", () => {
    it.effect.each([
      ["quote Server", "UPDATE quotes SET server_id = '900000000000000009' WHERE id = 1"],
      ["quote number", "UPDATE quotes SET number = 9 WHERE id = 1"],
      ["quote Author", "UPDATE quotes SET author_id = '800000000000000009' WHERE id = 1"],
      ["quote text", "UPDATE quotes SET text = 'spaced out' WHERE number = 3"],
      [
        "quote created_at",
        "UPDATE quotes SET created_at = '2020-01-01T00:00:00.000Z' WHERE id = 1",
      ],
      ["live quote deleted_at", `UPDATE quotes SET deleted_at = '${migratedAt}' WHERE id = 1`],
      [
        "Deleted Quote deleted_at",
        "UPDATE quotes SET deleted_at = NULL WHERE deleted_at IS NOT NULL",
      ],
      [
        "Deleted Quote time",
        "UPDATE quotes SET deleted_at = '2026-12-26T10:00:00.001Z' WHERE deleted_at IS NOT NULL",
      ],
      [
        "Custom Command Server",
        "UPDATE custom_commands SET server_id = '900000000000000009' WHERE name = 'Hello'",
      ],
      ["Custom Command name", "UPDATE custom_commands SET name = 'Hallo' WHERE name = 'Hello'"],
      ["Custom Command name_key", "UPDATE custom_commands SET name_key = 'x' WHERE name = 'Hello'"],
      [
        "Custom Command Creator",
        "UPDATE custom_commands SET creator_id = '800000000000000009' WHERE name = 'Hello'",
      ],
      ["Custom Command text", "UPDATE custom_commands SET text = 'older text' WHERE name = 'dup'"],
      [
        "Custom Command created_at",
        "UPDATE custom_commands SET created_at = '2020-01-01T00:00:00.000Z' WHERE name = 'Hello'",
      ],
    ] as const)("%s", ([, statement]) => redAfter((sql) => sql.unsafe(statement)));

    it.effect("a removed Quote", () =>
      redAfter((sql) => sql.unsafe("DELETE FROM quotes WHERE id = 1")),
    );

    it.effect("an added Quote", () =>
      redAfter((sql) =>
        sql.unsafe(
          `INSERT INTO quotes (server_id, number, author_id, text, created_at) VALUES ('${A}', 7, '800000000000000001', 'x', '2020-01-01T00:00:00.000Z')`,
        ),
      ),
    );

    it.effect("a removed Custom Command", () =>
      redAfter((sql) => sql.unsafe("DELETE FROM custom_commands WHERE name = 'dance'")),
    );

    it.effect("an added Custom Command", () =>
      redAfter((sql) =>
        sql.unsafe(
          `INSERT INTO custom_commands (server_id, name, name_key, creator_id, text, created_at) VALUES ('${B}', 'gone', 'gone', '800000000000000001', 'removed', '2020-01-01T00:00:00.000Z')`,
        ),
      ),
    );
  });
});
