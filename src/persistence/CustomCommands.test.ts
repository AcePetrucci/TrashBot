import { assert, describe, it } from "@effect/vitest";
import { Effect, Layer, Option } from "effect";
import { CustomCommands } from "./CustomCommands.ts";
import * as Database from "./Database.ts";

const server = "100000000000000001";
const other = "100000000000000002";
const ann = "200000000000000001";

const run = <A, E>(effect: Effect.Effect<A, E, CustomCommands>) =>
  effect.pipe(Effect.provide(CustomCommands.layer.pipe(Layer.provide(Database.layerMemory))));

describe("CustomCommands", () => {
  it.effect("finds a Custom Command by name without case", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* commands.add({ serverId: server, name: "Dance", creatorId: ann, text: "x" });

        const found = yield* commands.find(server, "dANCE");
        assert.isTrue(Option.isSome(found) && found.value.name === "Dance");
        assert.isTrue(Option.isNone(yield* commands.find(other, "dance")));
      }),
    ),
  );

  it.effect("folds non-ASCII case and Unicode forms", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* commands.add({ serverId: server, name: "Ça\u0301", creatorId: ann, text: "x" });

        assert.isTrue(Option.isSome(yield* commands.find(server, "ç\u00e1")));
      }),
    ),
  );

  it.effect("refuses a second Custom Command of the same name in a Server", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* commands.add({ serverId: server, name: "dance", creatorId: ann, text: "x" });
        yield* commands.add({ serverId: other, name: "dance", creatorId: ann, text: "y" });

        const refused = yield* commands
          .add({ serverId: server, name: "DANCE", creatorId: ann, text: "z" })
          .pipe(Effect.flip);
        assert.strictEqual(refused._tag, "CustomCommandExists");

        const kept = yield* commands.find(server, "dance");
        assert.isTrue(Option.isSome(kept) && kept.value.text === "x");
      }),
    ),
  );

  it.effect("removes the row, so the name is free at once", () =>
    run(
      Effect.gen(function* () {
        const commands = yield* CustomCommands;
        yield* commands.add({ serverId: server, name: "dance", creatorId: ann, text: "x" });

        assert.isTrue(yield* commands.remove(server, "Dance"));
        assert.isFalse(yield* commands.remove(server, "dance"));
        assert.isTrue(Option.isNone(yield* commands.find(server, "dance")));

        yield* commands.add({ serverId: server, name: "dance", creatorId: ann, text: "new" });
        const found = yield* commands.find(server, "dance");
        assert.isTrue(Option.isSome(found) && found.value.text === "new");
      }),
    ),
  );
});
