import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Console, DateTime, Effect } from "effect";
import { Argument, Command } from "effect/cli";
import { resetCopy, targetFlag, targetLayer } from "../target.ts";
import { migrateV1 } from "./migrate.ts";
import { checkHashes, readSnapshot } from "./source.ts";

const command = Command.make(
  "migrate-v1",
  { folder: Argument.String("snapshot-folder"), target: targetFlag },
  Effect.fn(function* ({ folder, target }) {
    yield* checkHashes(folder);

    const snapshot = yield* readSnapshot(folder);
    const migratedAt = DateTime.formatIso(yield* DateTime.now);

    if (target === "copy") {
      yield* resetCopy;
    }

    const compared = yield* migrateV1(snapshot, migratedAt).pipe(
      Effect.provide(targetLayer(target)),
    );

    yield* Console.log(`Migrated into ${target}. The check compared ${compared} rows: green.`);
  }),
).pipe(Command.withDescription("Migrate a v1 snapshot into an empty target, then check it"));

command.pipe(
  Command.run({ version: "2.0.0" }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
