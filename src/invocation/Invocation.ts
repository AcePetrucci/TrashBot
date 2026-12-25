import { Context, Data, type Effect, type Option, Schema } from "effect";
import type { Message } from "./Message.ts";

export interface Member {
  readonly displayName: string;
  readonly avatarUrl: string;
}

export interface ServerInfo {
  readonly name: string;
  readonly iconUrl: string | null;
}

export interface Bot {
  readonly name: string;
  readonly avatarUrl: string;
}

export class DiscordError extends Schema.TaggedError<DiscordError>()("DiscordError", {
  operation: Schema.String,
  status: Schema.NullOr(Schema.Int),
  code: Schema.NullOr(Schema.Int),
}) {
  override get message() {
    return `${this.operation} failed (status ${this.status ?? "none"}, code ${this.code ?? "none"})`;
  }
}

export class ExpectedError extends Data.TaggedError("ExpectedError")<{
  readonly reply: Message;
}> {}

export class Invocation extends Context.Service<
  Invocation,
  {
    readonly serverId: string;
    readonly senderId: string;
    readonly bot: Bot;
    readonly reply: (message: Message) => Effect.Effect<void, DiscordError>;
    readonly member: (userId: string) => Effect.Effect<Option.Option<Member>, DiscordError>;
    readonly server: Effect.Effect<ServerInfo, DiscordError>;
  }
>()("trashbot/invocation/Invocation") {}

export class BotUser extends Context.Service<BotUser, Bot>()("trashbot/invocation/BotUser") {}

export interface LastMessage {
  readonly content: string;
  readonly timestamp: string;
}

export class DiscordApi extends Context.Service<
  DiscordApi,
  {
    readonly member: (
      serverId: string,
      userId: string,
    ) => Effect.Effect<Option.Option<Member>, DiscordError>;
    readonly post: (channelId: string, message: Message) => Effect.Effect<void, DiscordError>;
    readonly lastMessage: (
      channelId: string,
    ) => Effect.Effect<Option.Option<LastMessage>, DiscordError>;
  }
>()("trashbot/invocation/DiscordApi") {}

export class Servers extends Context.Service<
  Servers,
  { readonly get: (serverId: string) => Effect.Effect<ServerInfo, DiscordError> }
>()("trashbot/invocation/Servers") {}

export interface Transport {
  readonly begin: Effect.Effect<void, DiscordError>;
  readonly reply: (message: Message) => Effect.Effect<void, DiscordError>;
  readonly unexpected: (message: Message) => Effect.Effect<void, DiscordError>;
  readonly maintenance: (message: Message) => Effect.Effect<void, DiscordError>;
}

export type InvocationKind = "prefix" | "slash" | "button";
