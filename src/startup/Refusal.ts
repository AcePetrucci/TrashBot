import { Deferred, Duration, Effect, Schema } from "effect";
import type { Bot, DiscordError } from "../invocation/Invocation.ts";

export class Refusal extends Schema.TaggedError<Refusal>()("Refusal", {
  key: Schema.String,
  reason: Schema.String,
}) {
  override get message() {
    return `${this.key}: ${this.reason}`;
  }
}

export class Unauthorized extends Schema.TaggedError<Unauthorized>()("Unauthorized", {}) {}

export const MESSAGE_CONTENT_FLAGS = (1 << 18) | (1 << 19);

export const READY_DEADLINE = Duration.minutes(2);

export interface PreflightApi {
  readonly currentUser: Effect.Effect<Bot, Unauthorized | DiscordError>;
  readonly application: Effect.Effect<
    { readonly id: string; readonly flags: number },
    DiscordError
  >;
}

export const preflight = Effect.fn("preflight")(function* (api: PreflightApi) {
  const bot = yield* api.currentUser;
  const application = yield* api.application;

  if ((application.flags & MESSAGE_CONTENT_FLAGS) === 0) {
    return yield* new Refusal({
      key: "refusal:message-content",
      reason: "The application lacks the Message Content intent in the Developer Portal",
    });
  }

  return { bot, applicationId: application.id };
});

export const awaitReady = (ready: Deferred.Deferred<void>) =>
  Deferred.await(ready).pipe(
    Effect.timeoutOrElse({
      duration: READY_DEADLINE,
      orElse: () =>
        Effect.fail(
          new Refusal({
            key: "refusal:ready",
            reason: "No READY from the gateway within 2 minutes",
          }),
        ),
    }),
  );
