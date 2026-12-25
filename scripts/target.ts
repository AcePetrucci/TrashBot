import {
  Config,
  Console,
  DateTime,
  Effect,
  FileSystem,
  Layer,
  Path,
  Redacted,
  Schema,
} from "effect";
import { Flag } from "effect/cli";
import { dump, fileName } from "../src/dump/Dump.ts";
import * as Database from "../src/persistence/Database.ts";

export type Target = "prod" | "copy";

export const targetFlag = Flag.Literals("target", ["prod", "copy"]).pipe(
  Flag.withDescription("prod is DATABASE_URL in .env; copy is <SNAPSHOTS_DIR>/trashbot-copy.db"),
);

export class TargetRefused extends Schema.TaggedError<TargetRefused>()("TargetRefused", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}

export const snapshotsDir = Config.String("SNAPSHOTS_DIR");

export const copyFile = Effect.gen(function* () {
  const path = yield* Path.Path;

  return path.join(yield* snapshotsDir, "trashbot-copy.db");
});

const productionLayer = Effect.gen(function* () {
  const url = yield* Config.Redacted("DATABASE_URL");

  if ((yield* Database.databaseKind(url)) !== "production") {
    return yield* new TargetRefused({ reason: "--target prod needs a libsql:// DATABASE_URL" });
  }

  const authToken = yield* Config.Redacted("DATABASE_AUTH_TOKEN");

  return Database.layer({ url, authToken });
});

const copyLayer = Effect.gen(function* () {
  const file = yield* copyFile;

  return Database.layer({ url: Redacted.make(`file:${file.replaceAll("\\", "/")}`) });
});

export const targetLayer = (target: Target) =>
  Layer.unwrap(target === "prod" ? productionLayer : copyLayer);

export const resetCopy = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const file = yield* copyFile;

  yield* fs.remove(file, { force: true });
  yield* Console.log(`Removed ${file}`);
});

export const writeDump = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const text = yield* dump;
  const file = path.join(yield* snapshotsDir, fileName(yield* DateTime.now));

  yield* fs.writeFileString(file, text, { flag: "wx" });
  yield* Console.log(`Wrote ${file}`);

  return file;
});
