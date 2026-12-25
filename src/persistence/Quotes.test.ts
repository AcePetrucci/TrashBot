import { assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Option } from "effect";
import { SqlClient } from "effect/sql";
import * as Database from "./Database.ts";
import { Quotes } from "./Quotes.ts";

const server = "100000000000000001";
const other = "100000000000000002";
const ann = "200000000000000001";
const bob = "200000000000000002";

const addMany = (serverId: string, texts: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const quotes = yield* Quotes;

    for (const text of texts) {
      yield* quotes.add({ serverId, authorId: ann, text });
    }
  });

const numbers = (serverId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{
      readonly number: number;
      readonly deletedAt: string | null;
    }>`SELECT number, deleted_at FROM quotes WHERE server_id = ${serverId} ORDER BY number`;

    return rows.map((row) => `${row.number}${row.deletedAt === null ? "" : "d"}`);
  });

const run = <A, E>(effect: Effect.Effect<A, E, Quotes | SqlClient.SqlClient>) =>
  effect.pipe(Effect.provide(Quotes.layer.pipe(Layer.provideMerge(Database.layerMemory))));

describe("Quotes", () => {
  it.effect("numbers Quotes per Server from 1", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        const first = yield* quotes.add({ serverId: server, authorId: ann, text: "a" });
        const second = yield* quotes.add({ serverId: server, authorId: bob, text: "b" });
        const elsewhere = yield* quotes.add({ serverId: other, authorId: ann, text: "c" });

        assert.strictEqual(first.number, 1);
        assert.strictEqual(second.number, 2);
        assert.strictEqual(elsewhere.number, 1);
        assert.strictEqual(second.authorId, bob);
        assert.isNull(second.deletedAt);
      }),
    ),
  );

  it.effect("removes the highest live Quote and reuses its number", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["a", "b", "c"]);

        assert.strictEqual(yield* quotes.remove(server, 3), "deleted");
        assert.deepStrictEqual(yield* numbers(server), ["1", "2"]);

        const next = yield* quotes.add({ serverId: server, authorId: ann, text: "d" });
        assert.strictEqual(next.number, 3);
      }),
    ),
  );

  it.effect("soft-deletes any other live Quote and never reuses its number", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["a", "b", "c"]);

        assert.strictEqual(yield* quotes.remove(server, 2), "deleted");
        assert.deepStrictEqual(yield* numbers(server), ["1", "2d", "3"]);

        const next = yield* quotes.add({ serverId: server, authorId: ann, text: "d" });
        assert.strictEqual(next.number, 4);
      }),
    ),
  );

  it.effect("soft-deletes the highest live Quote when a Deleted Quote has a higher number", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        const sql = yield* SqlClient.SqlClient;
        yield* addMany(server, ["a", "b", "c"]);
        yield* sql`UPDATE quotes SET deleted_at = '2026-12-25T00:00:00.000Z' WHERE number = 3`;

        assert.strictEqual(yield* quotes.remove(server, 2), "deleted");
        assert.deepStrictEqual(yield* numbers(server), ["1", "2d", "3d"]);
      }),
    ),
  );

  it.effect("changes nothing for a Deleted Quote, also the highest one", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        const sql = yield* SqlClient.SqlClient;
        yield* addMany(server, ["a", "b", "c"]);
        yield* quotes.remove(server, 1);
        yield* sql`UPDATE quotes SET deleted_at = '2026-12-25T00:00:00.000Z' WHERE number = 3`;

        assert.strictEqual(yield* quotes.remove(server, 1), "alreadyDeleted");
        assert.strictEqual(yield* quotes.remove(server, 3), "alreadyDeleted");
        assert.deepStrictEqual(yield* numbers(server), ["1d", "2", "3d"]);
      }),
    ),
  );

  it.effect("reports a missing Quote Number", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["a"]);

        assert.strictEqual(yield* quotes.remove(server, 7), "missing");
        assert.strictEqual(yield* quotes.remove(other, 1), "missing");
      }),
    ),
  );

  it.effect("finds a Quote by number, a Deleted Quote too", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["a", "b"]);
        yield* quotes.remove(server, 1);

        const deleted = yield* quotes.byNumber(server, 1);
        assert.isTrue(Option.isSome(deleted) && deleted.value.deletedAt !== null);
        assert.isTrue(Option.isNone(yield* quotes.byNumber(server, 9)));
      }),
    ),
  );

  it.effect("picks random and search results from live Quotes only", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["Ça VA bien", "trash talk", "hidden trash"]);
        yield* quotes.remove(server, 2);

        for (let i = 0; i < 20; i++) {
          const random = yield* quotes.random(server);
          assert.isTrue(Option.isSome(random) && random.value.number !== 2);
        }

        const found = yield* quotes.search(server, "TRASH");
        assert.isTrue(Option.isSome(found) && found.value.number === 3);

        const folded = yield* quotes.search(server, "ça va");
        assert.isTrue(Option.isSome(folded) && folded.value.number === 1);

        assert.isTrue(Option.isNone(yield* quotes.search(server, "talk")));
        assert.isTrue(Option.isNone(yield* quotes.search(server, ".*")));
      }),
    ),
  );

  it.effect("matches a search on the NFC form of both sides", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["cafe\u0301 au lait"]);

        const found = yield* quotes.search(server, "caf\u00e9");
        assert.isTrue(Option.isSome(found));
      }),
    ),
  );

  it.effect("counts live Quotes for the ratio", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* quotes.add({ serverId: server, authorId: ann, text: "a" });
        yield* quotes.add({ serverId: server, authorId: bob, text: "b" });
        yield* quotes.add({ serverId: server, authorId: ann, text: "c" });
        yield* quotes.add({ serverId: server, authorId: bob, text: "d" });
        yield* quotes.remove(server, 1);

        assert.deepStrictEqual(yield* quotes.ratio(server, ann), { author: 1, total: 3 });
        assert.deepStrictEqual(yield* quotes.ratio(other, ann), { author: 0, total: 0 });
      }),
    ),
  );

  it.effect("has no live Quotes when every Quote is deleted", () =>
    run(
      Effect.gen(function* () {
        const quotes = yield* Quotes;
        yield* addMany(server, ["a", "b"]);
        yield* quotes.remove(server, 1);
        yield* quotes.remove(server, 2);

        assert.isTrue(Option.isNone(yield* quotes.random(server)));
        assert.strictEqual(yield* quotes.liveCount(server), 0);
        assert.isTrue(Option.isSome(yield* quotes.byNumber(server, 1)));
      }),
    ),
  );
});
