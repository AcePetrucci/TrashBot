import { Array, Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { migrate } from "../../src/persistence/migrations.ts";
import { check } from "./check.ts";
import { mapCustomCommands, mapQuotes } from "./mapping.ts";
import type { Snapshot } from "./source.ts";

export class TargetNotEmpty extends Schema.TaggedError<TargetNotEmpty>()("TargetNotEmpty", {
  rows: Schema.Int,
}) {
  override get message() {
    return `The target already has ${this.rows} rows in quotes and custom_commands. Stop.`;
  }
}

export class CheckFailed extends Schema.TaggedError<CheckFailed>()("CheckFailed", {
  compared: Schema.Int,
  problems: Schema.Array(Schema.String),
}) {
  override get message() {
    return `The migration check compared ${this.compared} rows and failed:\n${this.problems.join("\n")}`;
  }
}

const Rows = Schema.Struct({ rows: Schema.Int });

const existingRows = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const tables = yield* sql`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name IN ('quotes', 'custom_commands')
  `;

  if (tables.length === 0) {
    return 0;
  }

  const [row] = yield* Schema.decodeUnknownEffect(Schema.Tuple([Rows]))(
    yield* sql`SELECT (SELECT COUNT(*) FROM quotes) + (SELECT COUNT(*) FROM custom_commands) AS rows`,
  );

  return row.rows;
});

export const migrateV1 = Effect.fn("migrateV1")(function* (snapshot: Snapshot, migratedAt: string) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* existingRows;

  if (rows > 0) {
    return yield* new TargetNotEmpty({ rows });
  }

  yield* migrate;

  const quotes = mapQuotes(snapshot, migratedAt);
  const commands = yield* mapCustomCommands(snapshot);

  const insertAll = (table: string, rows: ReadonlyArray<Record<string, unknown>>) =>
    Array.match(rows, {
      onEmpty: () => [],
      onNonEmpty: (nonEmpty) => [sql`INSERT INTO ${sql(table)} ${sql.insert(nonEmpty)}`],
    });

  yield* sql.batch([...insertAll("quotes", quotes), ...insertAll("custom_commands", commands)]);

  const result = yield* check(snapshot, migratedAt);

  if (result.problems.length > 0) {
    return yield* new CheckFailed(result);
  }

  return result.compared;
});
