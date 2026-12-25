import { Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { nameKey } from "../../src/persistence/nameKey.ts";
import { duplicateGroups, keptCommands } from "./mapping.ts";
import type { Snapshot, V1Command, V1Quote } from "./source.ts";

const TargetQuote = Schema.Struct({
  serverId: Schema.String,
  number: Schema.Int,
  authorId: Schema.String,
  text: Schema.String,
  createdAt: Schema.String,
  deletedAt: Schema.NullOr(Schema.String),
});

const TargetCommand = Schema.Struct({
  serverId: Schema.String,
  name: Schema.String,
  nameKey: Schema.String,
  creatorId: Schema.String,
  text: Schema.String,
  createdAt: Schema.String,
});

export interface Counts {
  readonly quotes: number;
  readonly deletedQuotes: number;
  readonly customCommands: number;
}

const zero: Counts = { quotes: 0, deletedQuotes: 0, customCommands: 0 };

const bump = (counts: Map<string, Counts>, serverId: string, change: Partial<Counts>) => {
  const current = counts.get(serverId) ?? zero;

  counts.set(serverId, {
    quotes: current.quotes + (change.quotes ?? 0),
    deletedQuotes: current.deletedQuotes + (change.deletedQuotes ?? 0),
    customCommands: current.customCommands + (change.customCommands ?? 0),
  });
};

export const sourceCounts = (snapshot: Snapshot) => {
  const counts = new Map<string, Counts>();

  for (const quote of snapshot.quotes) {
    bump(counts, quote.guildID, { quotes: 1, deletedQuotes: quote.deleted ? 1 : 0 });
  }

  for (const command of snapshot.commands.filter((command) => !command.deleted)) {
    bump(counts, command.guildID, { customCommands: 1 });
  }

  for (const group of duplicateGroups(snapshot.commands).values()) {
    const [first] = group;

    if (first !== undefined) {
      bump(counts, first.guildID, { customCommands: 1 - group.length });
    }
  }

  return counts;
};

const targetCounts = (
  quotes: ReadonlyArray<typeof TargetQuote.Type>,
  commands: ReadonlyArray<typeof TargetCommand.Type>,
) => {
  const counts = new Map<string, Counts>();

  for (const quote of quotes) {
    bump(counts, quote.serverId, { quotes: 1, deletedQuotes: quote.deletedAt === null ? 0 : 1 });
  }

  for (const command of commands) {
    bump(counts, command.serverId, { customCommands: 1 });
  }

  return counts;
};

const compareCounts = (expected: Map<string, Counts>, actual: Map<string, Counts>) => {
  const servers = new Set([...expected.keys(), ...actual.keys()]);

  return [...servers].flatMap((serverId) => {
    const want = expected.get(serverId) ?? zero;
    const got = actual.get(serverId) ?? zero;

    return (["quotes", "deletedQuotes", "customCommands"] as const)
      .filter((field) => want[field] !== got[field])
      .map((field) => `Server ${serverId}: ${field} is ${got[field]}, expected ${want[field]}`);
  });
};

const quoteKey = (serverId: string, number: number) => `${serverId}#${number}`;
const commandKey = (serverId: string, name: string) => `${serverId}!${name}`;

const quoteProblems = (source: V1Quote, target: typeof TargetQuote.Type, migratedAt: string) => {
  const where = `Quote ${quoteKey(source.guildID, source.indexNum.value)}`;
  const deletedAt = source.deleted ? migratedAt : null;

  return [
    target.authorId === source.authorID ? null : `${where}: author_id differs`,
    target.text === source.quote ? null : `${where}: text differs`,
    target.createdAt === source.createdAt.toISOString() ? null : `${where}: created_at differs`,
    target.deletedAt === deletedAt ? null : `${where}: deleted_at differs`,
  ].filter((problem) => problem !== null);
};

const commandProblems = (source: V1Command, target: typeof TargetCommand.Type) => {
  const where = `Custom Command ${source.guildID} #${source._id.toHexString()}`;

  return [
    target.nameKey === nameKey(source.commandName) ? null : `${where}: name_key differs`,
    target.creatorId === source.authorID ? null : `${where}: creator_id differs`,
    target.text === source.commandText ? null : `${where}: text differs`,
    target.createdAt === source.createdAt.toISOString() ? null : `${where}: created_at differs`,
  ].filter((problem) => problem !== null);
};

const compareRows = <S, T>(options: {
  readonly label: string;
  readonly sources: ReadonlyArray<S>;
  readonly targets: ReadonlyArray<T>;
  readonly sourceKey: (source: S) => string;
  readonly targetKey: (target: T) => string;
  readonly problems: (source: S, target: T) => ReadonlyArray<string>;
}) => {
  const targets = new Map(options.targets.map((target) => [options.targetKey(target), target]));
  const sourceKeys = new Set(options.sources.map(options.sourceKey));
  const problems: Array<string> = [];
  let compared = 0;

  for (const source of options.sources) {
    const target = targets.get(options.sourceKey(source));

    if (target === undefined) {
      problems.push(`${options.label} ${options.sourceKey(source)}: missing in the target`);
      continue;
    }

    compared++;
    problems.push(...options.problems(source, target));
  }

  for (const key of targets.keys()) {
    if (!sourceKeys.has(key)) {
      problems.push(`${options.label} ${key}: in the target, but not in the source`);
    }
  }

  return { compared, problems };
};

export const check = Effect.fn("check")(function* (snapshot: Snapshot, migratedAt: string) {
  const sql = yield* SqlClient.SqlClient;
  const quotes = yield* Schema.decodeUnknownEffect(Schema.Array(TargetQuote))(
    yield* sql`SELECT * FROM quotes`,
  );
  const commands = yield* Schema.decodeUnknownEffect(Schema.Array(TargetCommand))(
    yield* sql`SELECT * FROM custom_commands`,
  );
  const kept = yield* keptCommands(snapshot);

  const quoteResult = compareRows({
    label: "quotes",
    sources: snapshot.quotes,
    targets: quotes,
    sourceKey: (quote) => quoteKey(quote.guildID, quote.indexNum.value),
    targetKey: (quote) => quoteKey(quote.serverId, quote.number),
    problems: (source, target) => quoteProblems(source, target, migratedAt),
  });
  const commandResult = compareRows({
    label: "custom_commands",
    sources: kept,
    targets: commands,
    sourceKey: (command) => commandKey(command.guildID, command.commandName),
    targetKey: (command) => commandKey(command.serverId, command.name),
    problems: commandProblems,
  });

  return {
    compared: quoteResult.compared + commandResult.compared,
    problems: [
      ...compareCounts(sourceCounts(snapshot), targetCounts(quotes, commands)),
      ...quoteResult.problems,
      ...commandResult.problems,
    ],
  };
});
