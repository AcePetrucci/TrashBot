import { Console, Duration, Effect, FileSystem, Schedule, Schema, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

export class FlyRefused extends Schema.TaggedError<FlyRefused>()("FlyRefused", {
  reason: Schema.String,
}) {
  override get message() {
    return this.reason;
  }
}

export interface FlyResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

export type Production =
  | { readonly _tag: "NoApp" }
  | { readonly _tag: "NoMachine" }
  | { readonly _tag: "Machine"; readonly id: string; readonly state: string };

const APP_MISSING = /could not find app|app not found|not find app/iu;
const NO_MACHINES = /no machines/iu;
const APP_LINE = /^app\s*=\s*["']([^"']+)["']/mu;

const Machines = Schema.Array(Schema.Struct({ id: Schema.String, state: Schema.String }));

export const appName = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const name = APP_LINE.exec(yield* fs.readFileString("fly.toml"))?.[1];

  if (name === undefined) {
    return yield* new FlyRefused({ reason: "fly.toml has no app name" });
  }

  return name;
});

const text = <E>(stream: Stream.Stream<Uint8Array, E>) =>
  stream.pipe(Stream.decodeText(), Stream.mkString);

export const fly = (args: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const handle = yield* spawner.spawn(ChildProcess.make("fly", args));
    const [stdout, stderr, exitCode] = yield* Effect.all(
      [text(handle.stdout), text(handle.stderr), handle.exitCode],
      { concurrency: "unbounded" },
    );

    return { exitCode: Number(exitCode), stdout, stderr } satisfies FlyResult;
  }).pipe(
    Effect.scoped,
    Effect.mapError(
      () => new FlyRefused({ reason: "flyctl did not run: install it and run fly auth login" }),
    ),
  );

const firstLine = (value: string) => value.trim().split("\n", 1)[0] ?? "";

export const classifyList = (result: FlyResult) =>
  Effect.gen(function* () {
    if (result.exitCode !== 0 && APP_MISSING.test(result.stderr)) {
      return { _tag: "NoApp" } satisfies Production;
    }

    if (result.exitCode !== 0) {
      return yield* new FlyRefused({
        reason: `fly machine list failed: ${firstLine(result.stderr)}`,
      });
    }

    const listed = result.stdout.trim();

    if (listed === "" || listed === "null" || NO_MACHINES.test(listed)) {
      return { _tag: "NoMachine" } satisfies Production;
    }

    const machines = yield* Schema.decodeEffect(Schema.fromJsonString(Machines))(listed).pipe(
      Effect.mapError(() => new FlyRefused({ reason: "fly machine list printed no machine list" })),
    );
    const [machine, ...others] = machines;

    if (machine === undefined) {
      return { _tag: "NoMachine" } satisfies Production;
    }

    if (others.length > 0) {
      return yield* new FlyRefused({ reason: `The app has ${machines.length} Machines, not one` });
    }

    return { _tag: "Machine", id: machine.id, state: machine.state } satisfies Production;
  });

export const production = Effect.gen(function* () {
  const app = yield* appName;

  return yield* classifyList(yield* fly(["machine", "list", "-a", app, "--json"]));
});

const succeeded = (action: string) => (result: FlyResult) => {
  if (result.exitCode === 0) {
    return Effect.void;
  }

  return Effect.fail(new FlyRefused({ reason: `${action} failed: ${firstLine(result.stderr)}` }));
};

const inState = (state: string) =>
  Effect.gen(function* () {
    const current = yield* production;

    if (current._tag !== "Machine" || current.state !== state) {
      return yield* new FlyRefused({ reason: `The Machine is not ${state} after 60 seconds` });
    }
  });

const waitFor = (state: string) =>
  inState(state).pipe(Effect.retry({ schedule: Schedule.spaced(Duration.seconds(2)), times: 30 }));

export const stopMachine = Effect.fn("stopMachine")(function* (id: string) {
  const app = yield* appName;

  yield* Console.log(`Stopping the production Machine ${id}…`);
  yield* fly(["machine", "stop", id, "-a", app]).pipe(
    Effect.flatMap(succeeded("fly machine stop")),
  );
  yield* waitFor("stopped");
  yield* Console.log("Production is stopped.");
});

export const startMachine = Effect.fn("startMachine")(function* (id: string) {
  const app = yield* appName;

  yield* Console.log(`Starting the production Machine ${id}…`);
  yield* fly(["machine", "start", id, "-a", app]).pipe(
    Effect.flatMap(succeeded("fly machine start")),
  );
  yield* Console.log("Production is running.");
});
