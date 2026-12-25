import { DateTime, Effect, Predicate, Schema } from "effect";
import { SqlClient } from "effect/sql";

export class UnsupportedValue extends Schema.TaggedError<UnsupportedValue>()("UnsupportedValue", {
  table: Schema.String,
  column: Schema.String,
}) {
  override get message() {
    return `${this.table}.${this.column} holds a value the dump cannot write`;
  }
}

export class RestoreRefused extends Schema.TaggedError<RestoreRefused>()("RestoreRefused", {
  tables: Schema.Array(Schema.String),
}) {
  override get message() {
    return `The target is not empty: it has the tables ${this.tables.join(", ")}`;
  }
}

const SchemaRow = Schema.Struct({
  type: Schema.String,
  name: Schema.String,
  sql: Schema.NullOr(Schema.String),
});

const ColumnRow = Schema.Struct({ name: Schema.String });

const isInternal = (name: string) =>
  name.startsWith("sqlite_") || name.startsWith("libsql_") || name.startsWith("_");

const quoteIdentifier = (name: string) => `"${name.replaceAll('"', '""')}"`;

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const literal = (value: unknown) => {
  if (value === null || value === undefined) {
    return "NULL";
  }

  if (Predicate.isNumber(value) || Predicate.isBigInt(value)) {
    return String(value);
  }

  if (value instanceof ArrayBuffer) {
    return `X'${hex(new Uint8Array(value))}'`;
  }

  if (value instanceof Uint8Array) {
    return `X'${hex(value)}'`;
  }

  if (Predicate.isString(value)) {
    return `'${value.replaceAll("'", "''")}'`;
  }

  return null;
};

const userObjects = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`
    SELECT type, name, sql FROM sqlite_master
    WHERE type IN ('table', 'index', 'view', 'trigger')
    ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'view' THEN 2 ELSE 3 END, name
  `.withoutTransform;
  const objects = yield* Schema.decodeUnknownEffect(Schema.Array(SchemaRow))(rows);

  return objects.filter((object) => !isInternal(object.name));
});

const tableNames = Effect.map(userObjects, (objects) =>
  objects.filter((object) => object.type === "table").map((object) => object.name),
);

const tableInserts = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient;
  const info = yield* sql.unsafe(`PRAGMA table_info(${quoteIdentifier(table)})`).withoutTransform;
  const columns = (yield* Schema.decodeUnknownEffect(Schema.Array(ColumnRow))(info)).map(
    (column) => column.name,
  );
  const columnList = columns.map(quoteIdentifier).join(", ");
  const rows = yield* sql.unsafe<Record<string, unknown>>(
    `SELECT ${columnList} FROM ${quoteIdentifier(table)} ORDER BY rowid`,
  ).withoutTransform;

  const statements: Array<string> = [];

  for (const row of rows) {
    const values: Array<string> = [];

    for (const column of columns) {
      const value = literal(row[column]);

      if (value === null) {
        return yield* new UnsupportedValue({ table, column });
      }

      values.push(value);
    }

    statements.push(
      `INSERT INTO ${quoteIdentifier(table)} (${columnList}) VALUES (${values.join(", ")});`,
    );
  }

  return statements;
});

export const dump = Effect.gen(function* () {
  const objects = yield* userObjects;
  const now = DateTime.formatIso(yield* DateTime.now);
  const tables = objects.filter((object) => object.type === "table");
  const others = objects.filter((object) => object.type !== "table" && object.sql !== null);
  const inserts = yield* Effect.forEach(tables, (table) => tableInserts(table.name));

  return [
    `-- TrashBot dump ${now}`,
    ...tables.map((table) => `${table.sql};`),
    ...inserts.flat(),
    ...others.map((object) => `${object.sql};`),
    "",
  ].join("\n");
});

const withoutHeader = (text: string) => {
  const lines = text.split("\n");
  const first = lines.findIndex((line) => !line.startsWith("--"));

  if (first === -1) {
    return "";
  }

  return lines.slice(first).join("\n");
};

export const splitStatements = (text: string) => {
  const statements: Array<string> = [];
  let current = "";
  let quoted = false;

  for (const char of withoutHeader(text)) {
    if (char === "'") {
      quoted = !quoted;
    }

    if (char === ";" && !quoted) {
      statements.push(current);
      current = "";
      continue;
    }

    current += char;
  }

  statements.push(current);

  return statements
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
};

export const restore = Effect.fn("Dump.restore")(function* (text: string) {
  const sql = yield* SqlClient.SqlClient;
  const existing = yield* tableNames;

  if (existing.length > 0) {
    return yield* new RestoreRefused({ tables: existing });
  }

  yield* sql.batch(splitStatements(text).map((statement) => sql.unsafe(statement)));
});

export const fileName = (now: DateTime.Utc) =>
  `trashbot-${DateTime.formatIso(now)
    .replace(/\.\d{3}Z$/, "Z")
    .replaceAll(":", "-")}.sql`;
