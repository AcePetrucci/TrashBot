import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Console, Effect, FileSystem } from "effect";
import { Argument, Command } from "effect/cli";
import { dump, restore } from "../src/dump/Dump.ts";
import { migrate } from "../src/persistence/migrations.ts";
import { resetCopy, targetFlag, targetLayer, writeDump } from "./target.ts";

const migrateCommand = Command.make(
  "migrate",
  { target: targetFlag },
  Effect.fn(function* ({ target }) {
    if (target === "prod") {
      yield* writeDump.pipe(Effect.provide(targetLayer("prod")));
    }

    const applied = yield* migrate.pipe(Effect.provide(targetLayer(target)));
    yield* Console.log(
      applied.length === 0
        ? "No migration to run"
        : `Ran ${applied.map(([id, name]) => `${id}_${name}`).join(", ")}`,
    );
  }),
).pipe(Command.withDescription("Run the migrations; on prod, dump first"));

const dumpCommand = Command.make("dump", {}, () =>
  writeDump.pipe(Effect.provide(targetLayer("prod")), Effect.asVoid),
).pipe(Command.withDescription("Write a dump of production to the snapshots folder"));

const restoreCommand = Command.make(
  "restore",
  { file: Argument.String("file"), target: targetFlag },
  Effect.fn(function* ({ file, target }) {
    const fs = yield* FileSystem.FileSystem;
    const text = yield* fs.readFileString(file);

    if (target === "copy") {
      yield* resetCopy;
    }

    yield* restore(text).pipe(Effect.provide(targetLayer(target)));
    yield* Console.log(`Restored ${file} into ${target}`);
  }),
).pipe(Command.withDescription("Write a dump into an empty target"));

const copyCommand = Command.make("copy", {}, () =>
  Effect.gen(function* () {
    const text = yield* dump.pipe(Effect.provide(targetLayer("prod")));

    yield* resetCopy;
    yield* restore(text).pipe(Effect.provide(targetLayer("copy")));
    yield* Console.log("Copied production into the copy");
  }),
).pipe(Command.withDescription("Write <SNAPSHOTS_DIR>/trashbot-copy.db from production"));

Command.make("db").pipe(
  Command.withSubcommands([migrateCommand, dumpCommand, restoreCommand, copyCommand]),
  Command.run({ version: "2.0.0" }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
