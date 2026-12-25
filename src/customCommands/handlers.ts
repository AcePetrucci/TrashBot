import { Effect, Option } from "effect";
import { expected } from "../invocation/expected.ts";
import { Invocation } from "../invocation/Invocation.ts";
import { CustomCommands } from "../persistence/CustomCommands.ts";
import { fill, usageLine } from "./placeholders.ts";
import {
  addedReply,
  addUsageReply,
  badNameReply,
  deletedReply,
  existsReply,
  missingValuesReply,
  reservedReply,
  runReply,
  tooLongReply,
  unknownReply,
} from "./replies.ts";
import { nameProblem, TEXT_LIMIT } from "./rules.ts";

export const exists = Effect.fn("CustomCommand.exists")(function* (serverId: string, name: string) {
  const commands = yield* CustomCommands;

  return Option.isSome(yield* commands.find(serverId, name));
});

export const runCommand = Effect.fn("runCommand")(function* (
  name: string,
  values: string,
  silentIfMissing: boolean,
) {
  const invocation = yield* Invocation;
  const commands = yield* CustomCommands;
  const found = yield* commands.find(invocation.serverId, name);

  if (Option.isNone(found) && silentIfMissing) {
    return;
  }

  if (Option.isNone(found)) {
    return yield* expected(unknownReply(invocation.bot, name));
  }

  const command = found.value;
  const text = fill(command.text, values);

  if (text === null) {
    return yield* expected(
      missingValuesReply(invocation.bot, usageLine(command.name, command.text)),
    );
  }

  yield* invocation.reply(runReply(command, text, yield* invocation.server));
});

export const addCommand = Effect.fn("addCommand")(function* (name: string, text: string) {
  const invocation = yield* Invocation;
  const commands = yield* CustomCommands;
  const problem = nameProblem(name);

  if (problem === "bad") {
    return yield* expected(badNameReply(invocation.bot));
  }

  if (problem === "reserved") {
    return yield* expected(reservedReply(invocation.bot, name));
  }

  if (text === "") {
    return yield* expected(addUsageReply(invocation.bot));
  }

  if (text.length > TEXT_LIMIT) {
    return yield* expected(tooLongReply(invocation.bot, text.length));
  }

  const server = yield* invocation.server;
  const added = yield* commands
    .add({ serverId: invocation.serverId, name, creatorId: invocation.senderId, text })
    .pipe(
      Effect.catchTag("CustomCommandExists", () => expected(existsReply(invocation.bot, name))),
    );

  yield* invocation.reply(addedReply(added, server));
});

export const deleteCommand = Effect.fn("deleteCommand")(function* (name: string) {
  const invocation = yield* Invocation;
  const commands = yield* CustomCommands;

  if (!(yield* commands.remove(invocation.serverId, name))) {
    return yield* expected(unknownReply(invocation.bot, name));
  }

  yield* invocation.reply(deletedReply(yield* invocation.server, name));
});
