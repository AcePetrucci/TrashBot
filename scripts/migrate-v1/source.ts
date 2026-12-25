import { EJSON, Int32, ObjectId } from "bson";
import { createHash } from "node:crypto";
import { Effect, FileSystem, Path, Schema } from "effect";

export const expectedHashes = {
  "quotes.json": "af10ff1484917bf8872d1601f14429fed882fa7aeacf303e22a93074913077d0",
  "commands.json": "215ba5e6366c80ca71d14e5bad291745b401415f223e03006f1eb70a821ddda0",
} as const;

export const V1Quote = Schema.Struct({
  _id: Schema.instanceOf(ObjectId),
  guildID: Schema.String,
  authorID: Schema.String,
  quote: Schema.String,
  deleted: Schema.Boolean,
  indexNum: Schema.instanceOf(Int32),
  createdAt: Schema.instanceOf(Date),
});
export type V1Quote = typeof V1Quote.Type;

export const V1Command = Schema.Struct({
  _id: Schema.instanceOf(ObjectId),
  guildID: Schema.String,
  authorID: Schema.String,
  commandName: Schema.String,
  commandText: Schema.String,
  deleted: Schema.Boolean,
  createdAt: Schema.instanceOf(Date),
});
export type V1Command = typeof V1Command.Type;

export const Choices = Schema.Struct({
  choices: Schema.Array(
    Schema.Struct({ guildID: Schema.String, commandName: Schema.String, _id: Schema.String }),
  ),
});
export type Choices = typeof Choices.Type;

export interface Snapshot {
  readonly quotes: ReadonlyArray<V1Quote>;
  readonly commands: ReadonlyArray<V1Command>;
  readonly choices: Choices;
}

export class HashMismatch extends Schema.TaggedError<HashMismatch>()("HashMismatch", {
  file: Schema.String,
  actual: Schema.String,
}) {
  override get message() {
    return `${this.file} has SHA-256 ${this.actual}: something wrote to Atlas since 2026-12-25. Stop.`;
  }
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

const readBytes = Effect.fnUntraced(function* (folder: string, file: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  return yield* fs.readFile(path.join(folder, file));
});

const readText = Effect.fnUntraced(function* (folder: string, file: string) {
  return new TextDecoder("utf-8", { fatal: true }).decode(yield* readBytes(folder, file));
});

export const checkHashes = Effect.fn("checkHashes")(function* (folder: string) {
  for (const [file, expected] of Object.entries(expectedHashes)) {
    const actual = sha256(yield* readBytes(folder, file));

    if (actual !== expected) {
      return yield* new HashMismatch({ file, actual });
    }
  }
});

export const readSnapshot = Effect.fn("readSnapshot")(function* (folder: string) {
  const quotes = EJSON.parse(yield* readText(folder, "quotes.json"), { relaxed: false });
  const commands = EJSON.parse(yield* readText(folder, "commands.json"), { relaxed: false });
  const choices = JSON.parse(yield* readText(folder, "choices.json"));

  return {
    quotes: yield* Schema.decodeUnknownEffect(Schema.Array(V1Quote))(quotes),
    commands: yield* Schema.decodeUnknownEffect(Schema.Array(V1Command))(commands),
    choices: yield* Schema.decodeUnknownEffect(Choices)(choices),
  } satisfies Snapshot;
});
