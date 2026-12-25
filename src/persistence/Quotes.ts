import { Context, DateTime, Effect, Layer, Option, Random, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

export const Quote = Schema.Struct({
  serverId: Schema.String,
  number: Schema.Int,
  authorId: Schema.String,
  text: Schema.String,
  createdAt: Schema.String,
  deletedAt: Schema.NullOr(Schema.String),
});
export type Quote = typeof Quote.Type;

export interface NewQuote {
  readonly serverId: string;
  readonly authorId: string;
  readonly text: string;
}

export type RemoveOutcome = "deleted" | "alreadyDeleted" | "missing";

const Ratio = Schema.Struct({ author: Schema.Int, total: Schema.Int });

const Count = Schema.Struct({ count: Schema.Int });

const Highest = Schema.Struct({ highest: Schema.NullOr(Schema.Int) });

const matches = (text: string, words: string) =>
  text.normalize("NFC").toLowerCase().includes(words.normalize("NFC").toLowerCase());

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const live = SqlSchema.findAll({
    Request: Schema.String,
    Result: Quote,
    execute: (serverId) =>
      sql`SELECT * FROM quotes WHERE server_id = ${serverId} AND deleted_at IS NULL`,
  });

  const findByNumber = SqlSchema.findOneOption({
    Request: Schema.Struct({ serverId: Schema.String, number: Schema.Int }),
    Result: Quote,
    execute: ({ serverId, number }) =>
      sql`SELECT * FROM quotes WHERE server_id = ${serverId} AND number = ${number}`,
  });

  const insert = SqlSchema.findOne({
    Request: Schema.Struct({
      serverId: Schema.String,
      authorId: Schema.String,
      text: Schema.String,
      createdAt: Schema.String,
    }),
    Result: Quote,
    execute: ({ serverId, authorId, text, createdAt }) => sql`
        INSERT INTO quotes (server_id, number, author_id, text, created_at)
        SELECT ${serverId}, COALESCE(MAX(number), 0) + 1, ${authorId}, ${text}, ${createdAt}
        FROM quotes WHERE server_id = ${serverId}
        RETURNING *
      `,
  });

  const countRatio = SqlSchema.findOne({
    Request: Schema.Struct({ serverId: Schema.String, authorId: Schema.String }),
    Result: Ratio,
    execute: ({ serverId, authorId }) => sql`
        SELECT COALESCE(SUM(author_id = ${authorId}), 0) AS author, COUNT(*) AS total
        FROM quotes WHERE server_id = ${serverId} AND deleted_at IS NULL
      `,
  });

  const countLive = SqlSchema.findOne({
    Request: Schema.String,
    Result: Count,
    execute: (serverId) =>
      sql`SELECT COUNT(*) AS count FROM quotes WHERE server_id = ${serverId} AND deleted_at IS NULL`,
  });

  const findHighest = SqlSchema.findOne({
    Request: Schema.String,
    Result: Highest,
    execute: (serverId) =>
      sql`SELECT MAX(number) AS highest FROM quotes WHERE server_id = ${serverId}`,
  });

  const PageRequest = Schema.Struct({
    serverId: Schema.String,
    offset: Schema.Int,
    limit: Schema.Int,
  });

  const findPage = SqlSchema.findAll({
    Request: PageRequest,
    Result: Quote,
    execute: ({ serverId, offset, limit }) => sql`
      SELECT * FROM quotes WHERE server_id = ${serverId}
      ORDER BY number LIMIT ${limit} OFFSET ${offset}
    `,
  });

  const findAll = SqlSchema.findAll({
    Request: Schema.String,
    Result: Quote,
    execute: (serverId) => sql`SELECT * FROM quotes WHERE server_id = ${serverId} ORDER BY number`,
  });

  const countAll = SqlSchema.findOne({
    Request: Schema.String,
    Result: Count,
    execute: (serverId) => sql`SELECT COUNT(*) AS count FROM quotes WHERE server_id = ${serverId}`,
  });

  const pick = (quotes: ReadonlyArray<Quote>) => Random.choice(quotes).pipe(Effect.option);

  const random = Effect.fn("Quotes.random")(function* (serverId: string) {
    return yield* pick(yield* live(serverId));
  });

  const search = Effect.fn("Quotes.search")(function* (serverId: string, words: string) {
    const found = (yield* live(serverId)).filter((quote) => matches(quote.text, words));

    return yield* pick(found);
  });

  const byNumber = Effect.fn("Quotes.byNumber")(function* (serverId: string, number: number) {
    return yield* findByNumber({ serverId, number });
  });

  const liveCount = Effect.fn("Quotes.liveCount")(function* (serverId: string) {
    return (yield* countLive(serverId)).count;
  });

  const ratio = Effect.fn("Quotes.ratio")(function* (serverId: string, authorId: string) {
    return yield* countRatio({ serverId, authorId });
  });

  const add = Effect.fn("Quotes.add")(function* (quote: NewQuote) {
    const createdAt = DateTime.formatIso(yield* DateTime.now);

    return yield* insert({ ...quote, createdAt });
  });

  const remove = Effect.fn("Quotes.remove")(function* (serverId: string, number: number) {
    const deletedAt = DateTime.formatIso(yield* DateTime.now);

    return yield* sql.withTransaction(
      Effect.gen(function* () {
        const found = yield* findByNumber({ serverId, number });

        if (Option.isNone(found)) {
          return "missing" satisfies RemoveOutcome;
        }

        if (found.value.deletedAt !== null) {
          return "alreadyDeleted" satisfies RemoveOutcome;
        }

        const { highest } = yield* findHighest(serverId);

        if (highest === number) {
          yield* sql`DELETE FROM quotes WHERE server_id = ${serverId} AND number = ${number}`;
          return "deleted" satisfies RemoveOutcome;
        }

        yield* sql`
            UPDATE quotes SET deleted_at = ${deletedAt}
            WHERE server_id = ${serverId} AND number = ${number}
          `;

        return "deleted" satisfies RemoveOutcome;
      }),
    );
  });

  const page = Effect.fn("Quotes.page")(function* (
    serverId: string,
    offset: number,
    limit: number,
  ) {
    return yield* findPage({ serverId, offset, limit });
  });

  const all = Effect.fn("Quotes.all")(function* (serverId: string) {
    return yield* findAll(serverId);
  });

  const rowCount = Effect.fn("Quotes.rowCount")(function* (serverId: string) {
    return (yield* countAll(serverId)).count;
  });

  return { random, search, byNumber, liveCount, ratio, add, remove, page, all, rowCount };
});

export class Quotes extends Context.Service<Quotes, Effect.Success<typeof make>>()(
  "trashbot/persistence/Quotes",
) {
  static readonly layer = Layer.effect(this, make);
}
