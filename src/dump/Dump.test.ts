import { assert, describe, it } from "@effect/vitest";
import { DateTime, Effect, Layer, Redacted } from "effect";
import { SqlClient } from "effect/sql";
import { CustomCommands } from "../persistence/CustomCommands.ts";
import * as Database from "../persistence/Database.ts";
import { Quotes } from "../persistence/Quotes.ts";
import { checkSchema } from "../persistence/SchemaCheck.ts";
import { dump, fileName, restore, splitStatements } from "./Dump.ts";

const server = "100000000000000001";
const ann = "200000000000000001";

const seeded = Layer.mergeAll(Quotes.layer, CustomCommands.layer).pipe(
  Layer.provideMerge(Database.layerMemory),
);

const empty = Database.layer({ url: Redacted.make(":memory:") });

const everyRow = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  return {
    quotes: yield* sql`SELECT * FROM quotes ORDER BY id`.withoutTransform,
    customCommands: yield* sql`SELECT * FROM custom_commands ORDER BY id`.withoutTransform,
    migrations:
      yield* sql`SELECT migration_id, name, created_at FROM effect_sql_migrations ORDER BY migration_id`
        .withoutTransform,
  };
});

const plain = (rows: unknown) => JSON.parse(JSON.stringify(rows));

describe("Dump", () => {
  it.effect("restores into an empty database every row and the migration ids", () =>
    Effect.gen(function* () {
      const quotes = yield* Quotes;
      const commands = yield* CustomCommands;
      yield* quotes.add({
        serverId: server,
        authorId: ann,
        text: "it's; a\n-- multi-line -- quote",
      });
      yield* quotes.add({ serverId: server, authorId: ann, text: "  spaced  " });
      yield* quotes.add({ serverId: server, authorId: ann, text: "third" });
      yield* quotes.remove(server, 2);
      yield* commands.add({
        serverId: server,
        name: "Ça",
        creatorId: ann,
        text: "${who} 'slaps'\n\"${target}\";",
      });

      const before = yield* everyRow;
      const text = yield* dump;

      const after = yield* Effect.gen(function* () {
        yield* restore(text);
        yield* checkSchema;
        return yield* everyRow;
      }).pipe(Effect.provide(empty));

      assert.strictEqual(before.quotes.length, 3);
      assert.deepStrictEqual(plain(after), plain(before));
    }).pipe(Effect.provide(seeded)),
  );

  it.effect("refuses a target with any table", () =>
    Effect.gen(function* () {
      const text = yield* dump;
      const refused = yield* restore(text).pipe(Effect.flip);

      assert.strictEqual(refused._tag, "RestoreRefused");
    }).pipe(Effect.provide(Database.layerMemory)),
  );

  it("splits statements only outside quoted text", () => {
    assert.deepStrictEqual(
      splitStatements(
        "-- header\n-- two\nCREATE TABLE t (a TEXT);\nINSERT INTO t VALUES ('a;b''c\n-- ;');\n",
      ),
      ["CREATE TABLE t (a TEXT)", "INSERT INTO t VALUES ('a;b''c\n-- ;')"],
    );
  });

  it("names a dump file by its UTC time", () => {
    const now = DateTime.makeUnsafe("2026-12-28T06:00:00.123Z");

    assert.strictEqual(fileName(now), "trashbot-2026-12-28T06-00-00Z.sql");
  });
});
