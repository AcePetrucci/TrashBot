import { Effect, Schema } from "effect";
import { nameKey } from "../../src/persistence/nameKey.ts";
import type { Snapshot, V1Command } from "./source.ts";

export class MissingChoice extends Schema.TaggedError<MissingChoice>()("MissingChoice", {
  serverId: Schema.String,
  rows: Schema.Int,
}) {
  override get message() {
    return `choices.json has no valid choice for a duplicate group of ${this.rows} rows in Server ${this.serverId}`;
  }
}

export const groupKey = (guildID: string, commandName: string) => `${guildID}\u0000${commandName}`;

export const duplicateGroups = (commands: ReadonlyArray<V1Command>) => {
  const groups = new Map<string, Array<V1Command>>();

  for (const command of commands.filter((command) => !command.deleted)) {
    const key = groupKey(command.guildID, command.commandName);
    groups.set(key, [...(groups.get(key) ?? []), command]);
  }

  return groups;
};

export const mapQuotes = (snapshot: Snapshot, migratedAt: string) =>
  snapshot.quotes.map((quote) => ({
    serverId: quote.guildID,
    number: quote.indexNum.value,
    authorId: quote.authorID,
    text: quote.quote,
    createdAt: quote.createdAt.toISOString(),
    deletedAt: quote.deleted ? migratedAt : null,
  }));

const chosen = Effect.fnUntraced(function* (snapshot: Snapshot, group: ReadonlyArray<V1Command>) {
  const [first] = group;

  if (first === undefined) {
    return yield* Effect.die("an empty duplicate group");
  }

  if (group.length === 1) {
    return first;
  }

  const choice = snapshot.choices.choices.find(
    (entry) => entry.guildID === first.guildID && entry.commandName === first.commandName,
  );
  const row = group.find((command) => command._id.toHexString() === choice?._id);

  if (row === undefined) {
    return yield* new MissingChoice({ serverId: first.guildID, rows: group.length });
  }

  return row;
});

export const keptCommands = Effect.fn("keptCommands")(function* (snapshot: Snapshot) {
  const groups = [...duplicateGroups(snapshot.commands).values()];

  return yield* Effect.forEach(groups, (group) => chosen(snapshot, group));
});

export const mapCustomCommands = Effect.fn("mapCustomCommands")(function* (snapshot: Snapshot) {
  const kept = yield* keptCommands(snapshot);

  return kept.map((command) => ({
    serverId: command.guildID,
    name: command.commandName,
    nameKey: nameKey(command.commandName),
    creatorId: command.authorID,
    text: command.commandText,
    createdAt: command.createdAt.toISOString(),
  }));
});
