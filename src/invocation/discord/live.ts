import { NodeHttpClient, NodeSocket } from "@effect/platform-node";
import { Cache, Discord, DiscordConfig, DiscordREST, DiscordRESTMemoryLive } from "dfx";
import type { DiscordRESTError } from "dfx/DiscordREST";
import { CachePrelude, DiscordGateway, DiscordLive, DispatchHook } from "dfx/gateway";
import { Context, Deferred, Effect, Layer, Option } from "effect";
import { HttpClient } from "effect/http";
import { Alert } from "../../alert/Alert.ts";
import type { AppConfig } from "../../config/AppConfig.ts";
import { Unauthorized } from "../../startup/Refusal.ts";
import { DiscordApi, DiscordError, Servers, type Transport } from "../Invocation.ts";
import type { Attachment, Message } from "../Message.ts";
import type { InvocationInput } from "../run.ts";
import {
  fromComponent,
  fromInteraction,
  fromMessage,
  type PrefixInput,
  type SlashInput,
} from "./mapping.ts";
import { EPHEMERAL, messagePayload } from "./payload.ts";
import { makeRefresher, type RefreshLinks } from "./refresh.ts";
import { definitions } from "./slash.ts";
import { memberAvatarUrl, serverIconUrl, userAvatarUrl } from "./urls.ts";

const INTENTS =
  Discord.GatewayIntentBits.Guilds |
  Discord.GatewayIntentBits.GuildMessages |
  Discord.GatewayIntentBits.MessageContent;

const UNKNOWN_MEMBER = 10007;
const UNKNOWN_USER = 10013;
const { DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE, CHANNEL_MESSAGE_WITH_SOURCE, UPDATE_MESSAGE } =
  Discord.InteractionCallbackTypes;

export class ApplicationId extends Context.Service<ApplicationId, string>()(
  "trashbot/invocation/discord/ApplicationId",
) {}

export const discordError = (operation: string) => (error: DiscordRESTError) => {
  if (error._tag === "ErrorResponse") {
    return new DiscordError({ operation, status: error.response.status, code: error.data.code });
  }

  if (error._tag === "RatelimitedResponse") {
    return new DiscordError({ operation, status: 429, code: null });
  }

  return new DiscordError({ operation, status: null, code: null });
};

const isLeft = (error: DiscordRESTError) =>
  error._tag === "ErrorResponse" &&
  (error.data.code === UNKNOWN_MEMBER || error.data.code === UNKNOWN_USER);

const isUnauthorized = (error: DiscordRESTError) =>
  error._tag === "ErrorResponse" && error.response.status === 401;

export const configLayer = (config: AppConfig["Service"]) =>
  DiscordConfig.layer({
    token: config.discordToken,
    gateway: {
      intents: INTENTS,
      presence: {
        since: null,
        activities: [{ name: config.botStatus, type: Discord.ActivityType.Playing }],
        status: Discord.PresenceUpdateStatus.Online,
        afk: false,
      },
    },
  });

const withFile = (rest: DiscordREST["Service"], message: Message) => {
  if (message.file === undefined) {
    return <A, E, R>(self: Effect.Effect<A, E, R>) => self;
  }

  return rest.withFiles([new File([message.file.content], message.file.name)]);
};

export const DiscordApiLive = Layer.effect(
  DiscordApi,
  Effect.gen(function* () {
    const rest = yield* DiscordREST;

    return DiscordApi.of({
      member: (serverId, userId) =>
        rest.getGuildMember(serverId, userId).pipe(
          Effect.map((member) =>
            Option.some({
              displayName: member.nick ?? member.user.global_name ?? member.user.username,
              avatarUrl: memberAvatarUrl(serverId, member.user, member.avatar),
            }),
          ),
          Effect.catchIf(isLeft, () => Effect.succeedNone),
          Effect.mapError(discordError("getGuildMember")),
        ),
      post: (channelId, message) =>
        rest
          .createMessage(channelId, messagePayload(message))
          .pipe(
            withFile(rest, message),
            Effect.asVoid,
            Effect.mapError(discordError("createMessage")),
          ),
      lastMessage: (channelId) =>
        rest.listMessages(channelId, { limit: 1 }).pipe(
          Effect.map((messages) =>
            Option.map(Option.fromNullishOr(messages?.[0]), (message) => ({
              content: message.content,
              timestamp: message.timestamp,
            })),
          ),
          Effect.mapError(discordError("listMessages")),
        ),
    });
  }),
);

export const restLayer = (config: AppConfig["Service"]) =>
  DiscordApiLive.pipe(
    Layer.provideMerge(DiscordRESTMemoryLive),
    Layer.provide(configLayer(config)),
    Layer.provide(NodeHttpClient.layerUndici),
  );

export const preflightApi = (rest: DiscordREST["Service"]) => ({
  currentUser: rest.getMyUser().pipe(
    Effect.map((user) => ({
      name: user.global_name ?? user.username,
      avatarUrl: userAvatarUrl(user),
    })),
    Effect.catchIf(isUnauthorized, () => Effect.fail(new Unauthorized())),
    Effect.mapError((error) =>
      error instanceof Unauthorized ? error : discordError("getMyUser")(error),
    ),
  ),
  application: rest.getMyApplication().pipe(
    Effect.map((application) => ({ id: application.id, flags: application.flags })),
    Effect.mapError(discordError("getMyApplication")),
  ),
});

export const register = (applicationId: string) =>
  Effect.gen(function* () {
    const rest = yield* DiscordREST;

    yield* rest
      .bulkSetApplicationCommands(applicationId, definitions)
      .pipe(Effect.mapError(discordError("bulkSetApplicationCommands")));
    yield* Effect.logInfo("Slash commands registered");
  });

export const linkRefresher = Effect.gen(function* () {
  const client = yield* HttpClient.HttpClient;
  const config = yield* DiscordConfig.DiscordConfig;

  return makeRefresher(client, config.rest.baseUrl, config.token);
});

const ServersLive = Layer.effect(
  Servers,
  Effect.gen(function* () {
    const guilds = yield* CachePrelude.guilds(Cache.memoryDriver());

    return Servers.of({
      get: (serverId) =>
        guilds.get(serverId).pipe(
          Effect.map((guild) => ({
            name: guild.name,
            iconUrl: serverIconUrl(guild.id, guild.icon),
          })),
          Effect.mapError(
            () => new DiscordError({ operation: "getGuild", status: null, code: null }),
          ),
        ),
    });
  }),
);

const dispatchHook = (ready: Deferred.Deferred<void>) =>
  Layer.succeed(DispatchHook, (payload) => {
    if (payload.t === "READY") {
      return Deferred.succeed(ready, undefined).pipe(Effect.andThen(Effect.logInfo("READY")));
    }

    if (payload.t === "RESUMED") {
      return Effect.logInfo("RESUMED");
    }

    return Effect.void;
  });

export const gatewayLayer = (config: AppConfig["Service"], ready: Deferred.Deferred<void>) =>
  Layer.mergeAll(ServersLive, Alert.layer.pipe(Layer.provideMerge(DiscordApiLive))).pipe(
    Layer.provideMerge(DiscordLive),
    Layer.provide(dispatchHook(ready)),
    Layer.provideMerge(configLayer(config)),
    Layer.provide(NodeSocket.layerWebSocketConstructor),
    Layer.provideMerge(NodeHttpClient.layerUndici),
  );

const prefixTransport = (
  rest: DiscordREST["Service"],
  refresh: RefreshLinks,
  input: PrefixInput,
): Transport => {
  const post = (message: Message) =>
    rest
      .createMessage(input.channelId, {
        ...messagePayload(message),
        message_reference: { message_id: input.messageId, fail_if_not_exists: false },
        allowed_mentions: { parse: [], replied_user: false },
      })
      .pipe(Effect.asVoid, Effect.mapError(discordError("createMessage")));

  const reply = (message: Message) => refresh(message).pipe(Effect.flatMap(post));

  return { begin: Effect.void, reply, unexpected: reply, maintenance: post };
};

const slashTransport = (
  rest: DiscordREST["Service"],
  refresh: RefreshLinks,
  applicationId: string,
  input: SlashInput,
): Transport => {
  const reply = (message: Message) =>
    refresh(message).pipe(
      Effect.flatMap((fresh) =>
        rest.updateOriginalWebhookMessage(applicationId, input.token, {
          payload: messagePayload(fresh),
        }),
      ),
      Effect.asVoid,
      Effect.mapError(discordError("updateOriginalWebhookMessage")),
    );

  return {
    begin: respond(rest, input, { type: DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE }),
    reply,
    unexpected: reply,
    maintenance: (message) => respond(rest, input, ephemeralMessage(message)),
  };
};

const respond = (
  rest: DiscordREST["Service"],
  input: SlashInput,
  payload: Discord.CreateInteractionResponseRequest,
) =>
  rest
    .createInteractionResponse(input.interactionId, input.token, { payload })
    .pipe(Effect.asVoid, Effect.mapError(discordError("createInteractionResponse")));

const ephemeralMessage = (message: Message) => ({
  type: CHANNEL_MESSAGE_WITH_SOURCE,
  data: { ...messagePayload(message), flags: EPHEMERAL },
});

const ephemeralFile = (
  rest: DiscordREST["Service"],
  input: SlashInput,
  message: Message,
  file: Attachment,
) =>
  respond(rest, input, {
    type: CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      ...messagePayload(message),
      flags: EPHEMERAL,
      attachments: [{ id: "0", filename: file.name }],
    },
  }).pipe(withFile(rest, message));

const buttonTransport = (
  rest: DiscordREST["Service"],
  refresh: RefreshLinks,
  input: SlashInput,
): Transport => ({
  begin: Effect.void,
  reply: (message) => {
    if (message.file !== undefined) {
      return ephemeralFile(rest, input, message, message.file);
    }

    if (message.ephemeral === true) {
      return respond(rest, input, ephemeralMessage(message));
    }

    return refresh(message).pipe(
      Effect.flatMap((fresh) =>
        respond(rest, input, { type: UPDATE_MESSAGE, data: messagePayload(fresh) }),
      ),
    );
  },
  unexpected: (message) =>
    respond(rest, input, { type: CHANNEL_MESSAGE_WITH_SOURCE, data: messagePayload(message) }),
  maintenance: (message) => respond(rest, input, ephemeralMessage(message)),
});

export const listen = <R>(run: (input: InvocationInput) => Effect.Effect<void, never, R>) =>
  Effect.gen(function* () {
    const gateway = yield* DiscordGateway;
    const rest = yield* DiscordREST;
    const applicationId = yield* ApplicationId;
    const refresh = yield* linkRefresher;
    const safely = (effect: Effect.Effect<void, never, R>) =>
      effect.pipe(Effect.catchCause((cause) => Effect.logError("dispatch failed", cause)));

    yield* gateway
      .handleDispatch("MESSAGE_CREATE", (message) => {
        const input = fromMessage(message);

        if (input === null) {
          return Effect.void;
        }

        return safely(
          run({ kind: "prefix", ...input, transport: prefixTransport(rest, refresh, input) }),
        );
      })
      .pipe(Effect.forkScoped);

    yield* gateway
      .handleDispatch("INTERACTION_CREATE", (interaction) => {
        const click = fromComponent(interaction);

        if (click !== null) {
          return safely(
            run({ kind: "button", ...click, transport: buttonTransport(rest, refresh, click) }),
          );
        }

        const input = fromInteraction(interaction);

        if (input === null) {
          return Effect.void;
        }

        return safely(
          run({
            kind: "slash",
            ...input,
            transport: slashTransport(rest, refresh, applicationId, input),
          }),
        );
      })
      .pipe(Effect.forkScoped);
  });
