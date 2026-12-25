import { Context, DateTime, Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { nameKey } from "./nameKey.ts";
import { isUniqueViolation } from "./uniqueViolation.ts";

export const CustomCommand = Schema.Struct({
  serverId: Schema.String,
  name: Schema.String,
  creatorId: Schema.String,
  text: Schema.String,
  createdAt: Schema.String,
});
export type CustomCommand = typeof CustomCommand.Type;

export interface NewCustomCommand {
  readonly serverId: string;
  readonly name: string;
  readonly creatorId: string;
  readonly text: string;
}

export class CustomCommandExists extends Schema.TaggedError<CustomCommandExists>()(
  "CustomCommandExists",
  { commandName: Schema.String },
) {}

const ByName = Schema.Struct({ serverId: Schema.String, nameKey: Schema.String });

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const findByKey = SqlSchema.findOneOption({
    Request: ByName,
    Result: CustomCommand,
    execute: ({ serverId, nameKey }) =>
      sql`SELECT * FROM custom_commands WHERE server_id = ${serverId} AND name_key = ${nameKey}`,
  });

  const insert = SqlSchema.findOne({
    Request: Schema.Struct({
      serverId: Schema.String,
      name: Schema.String,
      nameKey: Schema.String,
      creatorId: Schema.String,
      text: Schema.String,
      createdAt: Schema.String,
    }),
    Result: CustomCommand,
    execute: (row) => sql`INSERT INTO custom_commands ${sql.insert(row)} RETURNING *`,
  });

  const findPage = SqlSchema.findAll({
    Request: Schema.Struct({ serverId: Schema.String, offset: Schema.Int, limit: Schema.Int }),
    Result: CustomCommand,
    execute: ({ serverId, offset, limit }) => sql`
      SELECT * FROM custom_commands WHERE server_id = ${serverId}
      ORDER BY created_at, id LIMIT ${limit} OFFSET ${offset}
    `,
  });

  const findAll = SqlSchema.findAll({
    Request: Schema.String,
    Result: CustomCommand,
    execute: (serverId) =>
      sql`SELECT * FROM custom_commands WHERE server_id = ${serverId} ORDER BY created_at, id`,
  });

  const countAll = SqlSchema.findOne({
    Request: Schema.String,
    Result: Schema.Struct({ count: Schema.Int }),
    execute: (serverId) =>
      sql`SELECT COUNT(*) AS count FROM custom_commands WHERE server_id = ${serverId}`,
  });

  const page = Effect.fn("CustomCommands.page")(function* (
    serverId: string,
    offset: number,
    limit: number,
  ) {
    return yield* findPage({ serverId, offset, limit });
  });

  const all = Effect.fn("CustomCommands.all")(function* (serverId: string) {
    return yield* findAll(serverId);
  });

  const count = Effect.fn("CustomCommands.count")(function* (serverId: string) {
    return (yield* countAll(serverId)).count;
  });

  const find = Effect.fn("CustomCommands.find")(function* (serverId: string, name: string) {
    return yield* findByKey({ serverId, nameKey: nameKey(name) });
  });

  const add = Effect.fn("CustomCommands.add")(function* (command: NewCustomCommand) {
    const createdAt = DateTime.formatIso(yield* DateTime.now);

    return yield* insert({ ...command, nameKey: nameKey(command.name), createdAt }).pipe(
      Effect.mapError((error) =>
        error._tag === "SqlError" && isUniqueViolation(error)
          ? new CustomCommandExists({ commandName: command.name })
          : error,
      ),
    );
  });

  const remove = Effect.fn("CustomCommands.remove")(function* (serverId: string, name: string) {
    const deleted = yield* sql`
      DELETE FROM custom_commands WHERE server_id = ${serverId} AND name_key = ${nameKey(name)}
      RETURNING id
    `;

    return deleted.length > 0;
  });

  return { find, add, remove, page, all, count };
});

export class CustomCommands extends Context.Service<CustomCommands, Effect.Success<typeof make>>()(
  "trashbot/persistence/CustomCommands",
) {
  static readonly layer = Layer.effect(this, make);
}
