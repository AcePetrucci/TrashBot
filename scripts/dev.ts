import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Console, Effect, Exit } from "effect";
import { Command, Flag } from "effect/cli";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { FlyRefused, production, startMachine, stopMachine } from "./fly.ts";
import { copyFile } from "./target.ts";

export const DEV_STATUS = "Development Mode";

const takeOver = Effect.gen(function* () {
  const current = yield* production;

  if (current._tag !== "Machine") {
    yield* Console.log(
      "No production Machine yet (before the go-live): no takeover, no hand-back.",
    );
    return null;
  }

  if (current.state === "stopped") {
    yield* Console.log("Production is already stopped; it stays stopped after this session.");
    return null;
  }

  if (current.state !== "started") {
    return yield* new FlyRefused({
      reason: `Production is ${current.state}. Wait until it is started or stopped, then try again.`,
    });
  }

  yield* stopMachine(current.id).pipe(
    Effect.tapError(() =>
      Console.error("The takeover failed after the stop began. Check production: pnpm prod:start"),
    ),
  );

  return current.id;
});

const handBack = (machineId: string | null) =>
  Effect.gen(function* () {
    if (machineId === null) {
      return;
    }

    yield* startMachine(machineId).pipe(
      Effect.tapError((error) =>
        Console.error(`The hand-back failed: ${error.message}\nRun: pnpm prod:start`),
      ),
      Effect.orDie,
    );
  });

const databaseEnv = (db: "prod" | "copy") =>
  Effect.gen(function* () {
    if (db === "prod") {
      return {};
    }

    const file = yield* copyFile;

    return { DATABASE_URL: `file:${file.replaceAll("\\", "/")}` };
  });

const runBot = (db: "prod" | "copy") =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const env = { BOT_STATUS: DEV_STATUS, ...(yield* databaseEnv(db)) };
    const handle = yield* spawner.spawn(
      ChildProcess.make(process.execPath, ["--watch", "--env-file=.env", "src/main.ts"], {
        env,
        extendEnv: true,
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
      }),
    );

    return yield* handle.exitCode;
  }).pipe(Effect.scoped);

const dev = Command.make(
  "dev",
  { db: Flag.Literals("db", ["prod", "copy"]).pipe(Flag.withDefault("prod" as const)) },
  ({ db }) =>
    Effect.acquireUseRelease(
      takeOver,
      () => runBot(db),
      (machineId, exit) =>
        handBack(machineId).pipe(
          Effect.andThen(Exit.isFailure(exit) ? Effect.void : Console.log("The dev bot stopped.")),
        ),
    ),
).pipe(Command.withDescription("Take production over, run the bot in watch mode, hand back"));

dev.pipe(
  Command.run({ version: "2.0.0" }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
