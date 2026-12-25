import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Console, Effect } from "effect";
import { Command } from "effect/cli";
import { production, startMachine, stopMachine } from "./fly.ts";

const withMachine = <E, R>(action: (id: string) => Effect.Effect<void, E, R>) =>
  Effect.gen(function* () {
    const current = yield* production;

    if (current._tag !== "Machine") {
      yield* Console.log("No production Machine yet (before the go-live): nothing to do.");
      return;
    }

    yield* action(current.id);
  });

const stop = Command.make("stop", {}, () => withMachine(stopMachine));
const start = Command.make("start", {}, () => withMachine(startMachine));

Command.make("prod").pipe(
  Command.withSubcommands([stop, start]),
  Command.run({ version: "2.0.0" }),
  Effect.provide(NodeServices.layer),
  NodeRuntime.runMain,
);
