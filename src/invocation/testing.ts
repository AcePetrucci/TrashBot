import { Context, Effect, Layer, Option, Redacted, Ref } from "effect";
import { Alert } from "../alert/Alert.ts";
import { AppConfig } from "../config/AppConfig.ts";
import { CustomCommands } from "../persistence/CustomCommands.ts";
import * as Database from "../persistence/Database.ts";
import { Quotes } from "../persistence/Quotes.ts";
import type { BotCommand } from "./BotCommand.ts";
import {
  BotUser,
  DiscordApi,
  DiscordError,
  type InvocationKind,
  type LastMessage,
  type Member,
  Servers,
  type ServerInfo,
} from "./Invocation.ts";
import type { Message } from "./Message.ts";

export const SERVER = "100000000000000001";
export const OWNER = "300000000000000001";
export const MEMBER = "300000000000000002";
export const ALERT_CHANNEL = "400000000000000001";
export const BACKUP_CHANNEL = "400000000000000002";

export const bot = { name: "TrashBot", avatarUrl: "https://cdn.example/bot.png" };
export const server: ServerInfo = {
  name: "Test Server",
  iconUrl: "https://cdn.example/server.png",
};

export interface Post {
  readonly channelId: string;
  readonly message: Message;
}

export class TestDiscord extends Context.Service<
  TestDiscord,
  {
    readonly events: Ref.Ref<ReadonlyArray<string>>;
    readonly replies: Ref.Ref<ReadonlyArray<Message>>;
    readonly maintenance: Ref.Ref<ReadonlyArray<Message>>;
    readonly posts: Ref.Ref<ReadonlyArray<Post>>;
    readonly members: Ref.Ref<Record<string, Member>>;
    readonly lastMessages: Ref.Ref<Record<string, LastMessage>>;
    readonly failingChannels: Ref.Ref<ReadonlySet<string>>;
    readonly memberCalls: Ref.Ref<number>;
  }
>()("trashbot/invocation/testing/TestDiscord") {}

const testDiscord = Layer.effect(
  TestDiscord,
  Effect.gen(function* () {
    return TestDiscord.of({
      events: yield* Ref.make<ReadonlyArray<string>>([]),
      replies: yield* Ref.make<ReadonlyArray<Message>>([]),
      maintenance: yield* Ref.make<ReadonlyArray<Message>>([]),
      posts: yield* Ref.make<ReadonlyArray<Post>>([]),
      members: yield* Ref.make<Record<string, Member>>({}),
      lastMessages: yield* Ref.make<Record<string, LastMessage>>({}),
      failingChannels: yield* Ref.make<ReadonlySet<string>>(new Set()),
      memberCalls: yield* Ref.make(0),
    });
  }),
);

const discordApi = Layer.effect(
  DiscordApi,
  Effect.gen(function* () {
    const test = yield* TestDiscord;

    return DiscordApi.of({
      member: (_serverId, userId) =>
        Ref.update(test.memberCalls, (calls) => calls + 1).pipe(
          Effect.andThen(Ref.get(test.members)),
          Effect.map((members) => Option.fromNullishOr(members[userId])),
        ),
      post: (channelId, message) =>
        Effect.gen(function* () {
          if ((yield* Ref.get(test.failingChannels)).has(channelId)) {
            return yield* new DiscordError({
              operation: "createMessage",
              status: 403,
              code: 50013,
            });
          }

          yield* Ref.update(test.posts, (posts) => [...posts, { channelId, message }]);
        }),
      lastMessage: (channelId) =>
        Ref.get(test.lastMessages).pipe(
          Effect.map((messages) => Option.fromNullishOr(messages[channelId])),
        ),
    });
  }),
);

const servers = Layer.succeed(Servers, Servers.of({ get: () => Effect.succeed(server) }));

export const testConfig = (kind: "production" | "copy") =>
  Layer.succeed(AppConfig, {
    discordToken: Redacted.make("token"),
    databaseUrl: Redacted.make(kind === "copy" ? "file:copy.db" : "libsql://example.turso.io"),
    databaseAuthToken: undefined,
    databaseKind: kind,
    ownerId: OWNER,
    backupChannelId: BACKUP_CHANNEL,
    alertChannelId: ALERT_CHANNEL,
    botStatus: "!trash for help",
    logLevel: "Info" as const,
  });

export const discordLayer = (kind: "production" | "copy") =>
  Alert.layer.pipe(
    Layer.provideMerge(Layer.mergeAll(discordApi, servers, Layer.succeed(BotUser, bot))),
    Layer.provideMerge(testConfig(kind)),
    Layer.provideMerge(testDiscord),
  );

export const testLayer = (kind: "production" | "copy" = "production") =>
  Layer.mergeAll(Quotes.layer, CustomCommands.layer).pipe(
    Layer.provideMerge(Layer.mergeAll(discordLayer(kind), Database.layerMemory)),
  );

export const transport = Effect.gen(function* () {
  const test = yield* TestDiscord;

  const event = (name: string) => Ref.update(test.events, (events) => [...events, name]);

  return {
    begin: event("begin"),
    reply: (message: Message) =>
      Ref.update(test.replies, (replies) => [...replies, message]).pipe(
        Effect.andThen(event("reply")),
      ),
    unexpected: (message: Message) =>
      Ref.update(test.replies, (replies) => [...replies, message]).pipe(
        Effect.andThen(event("unexpected")),
      ),
    maintenance: (message: Message) =>
      Ref.update(test.maintenance, (messages) => [...messages, message]).pipe(
        Effect.andThen(event("maintenance")),
      ),
  };
});

export const input = (
  command: BotCommand,
  options: { readonly senderId?: string; readonly kind?: InvocationKind } = {},
) =>
  Effect.map(transport, (transport) => ({
    kind: options.kind ?? "prefix",
    serverId: SERVER,
    senderId: options.senderId ?? MEMBER,
    command,
    transport,
  }));

export const replies = Effect.gen(function* () {
  const test = yield* TestDiscord;

  return yield* Ref.get(test.replies);
});
