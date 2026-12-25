import { LibsqlClient } from "@effect/sql-libsql";
import { Effect, Layer, Redacted, Schema, String } from "effect";
import { migrate } from "./migrations.ts";

export type DatabaseKind = "production" | "copy";

export class DatabaseUrlRefused extends Schema.TaggedError<DatabaseUrlRefused>()(
  "DatabaseUrlRefused",
  { scheme: Schema.String },
) {
  override get message() {
    return `DATABASE_URL must start with file: (a copy) or libsql:// (production), not with ${this.scheme}`;
  }
}

export const databaseKind = (url: Redacted.Redacted<string>) => {
  const value = Redacted.value(url);

  if (value.startsWith("file:")) {
    return Effect.succeed<DatabaseKind>("copy");
  }

  if (value.startsWith("libsql://")) {
    return Effect.succeed<DatabaseKind>("production");
  }

  return Effect.fail(
    new DatabaseUrlRefused({ scheme: /^[a-z][a-z0-9+.-]*:/i.exec(value)?.[0] ?? "no scheme" }),
  );
};

export interface DatabaseOptions {
  readonly url: Redacted.Redacted<string>;
  readonly authToken?: Redacted.Redacted<string> | undefined;
}

export const layer = (options: DatabaseOptions) =>
  LibsqlClient.layer({
    url: Redacted.value(options.url),
    authToken: options.authToken,
    transformQueryNames: String.camelToSnake,
    transformResultNames: String.snakeToCamel,
  });

export const layerMemory = Layer.effectDiscard(migrate).pipe(
  Layer.provideMerge(layer({ url: Redacted.make(":memory:") })),
  Layer.orDie,
);
