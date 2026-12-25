import { Cause, Effect } from "effect";
import { Alert } from "./Alert.ts";
import { describeError } from "./describeError.ts";

export const alertOnFailure =
  (key: string) =>
  <A, E, R>(self: Effect.Effect<A, E, R>) =>
    self.pipe(
      Effect.asVoid,
      Effect.catchCause((cause) =>
        Effect.gen(function* () {
          if (Cause.hasInterruptsOnly(cause)) {
            return yield* Effect.failCause(cause);
          }

          const alert = yield* Alert;
          const described = describeError(Cause.squash(cause));

          yield* Effect.logError(`${key} failed`).pipe(
            Effect.annotateLogs({ error: described.tag, reason: described.message }),
          );
          yield* alert.alert({
            key: `${key}:${described.tag}`,
            errorTag: described.tag,
            errorMessage: described.message,
          });
        }),
      ),
    );
