import { Effect } from "effect";
import { Alert } from "../alert/Alert.ts";
import { describeError } from "../alert/describeError.ts";
import { Refusal, Unauthorized } from "./Refusal.ts";

const toRefusal = (key: string, error: unknown) => {
  if (error instanceof Refusal) {
    return error;
  }

  const described = describeError(error);

  return new Refusal({ key, reason: `${described.tag}: ${described.message}` });
};

const logRefusal = (refusal: Refusal) =>
  Effect.logError("refusal").pipe(
    Effect.annotateLogs({ alert: refusal.key, reason: refusal.reason }),
  );

export const refuse =
  (key: string) =>
  <A, E, R>(self: Effect.Effect<A, E, R>) =>
    self.pipe(
      Effect.catch((error) =>
        Effect.gen(function* () {
          if (error instanceof Unauthorized) {
            const refusal = new Refusal({
              key: "refusal:token",
              reason: "GET /users/@me answered 401: DISCORD_TOKEN is wrong",
            });
            yield* logRefusal(refusal);
            return yield* refusal;
          }

          const refusal = toRefusal(key, error);
          const alert = yield* Alert;

          yield* logRefusal(refusal);
          yield* alert.alert({
            key: refusal.key,
            errorTag: refusal._tag,
            errorMessage: refusal.reason,
          });

          return yield* refusal;
        }),
      ),
    );
