import { Cause, Duration, Effect, Redacted, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { describeError } from "../../alert/describeError.ts";
import { attachmentLinks, withFreshLinks } from "../links.ts";
import type { Message } from "../Message.ts";

const REFRESH_TIMEOUT = Duration.seconds(2);

const Refreshed = Schema.Struct({
  refreshed_urls: Schema.Array(
    Schema.Struct({ original: Schema.String, refreshed: Schema.String }),
  ),
});

export type RefreshLinks = (message: Message) => Effect.Effect<Message>;

export const makeRefresher = (
  client: HttpClient.HttpClient,
  baseUrl: string,
  token: Redacted.Redacted<string>,
): RefreshLinks => {
  const ok = client.pipe(HttpClient.filterStatusOk);

  return (message) => {
    const links = attachmentLinks(message);

    if (links.length === 0) {
      return Effect.succeed(message);
    }

    return HttpClientRequest.post(`${baseUrl}/attachments/refresh-urls`).pipe(
      HttpClientRequest.setHeader("Authorization", `Bot ${Redacted.value(token)}`),
      HttpClientRequest.bodyJsonUnsafe({ attachment_urls: links }),
      ok.execute,
      Effect.flatMap(HttpClientResponse.schemaBodyJson(Refreshed)),
      Effect.timeout(REFRESH_TIMEOUT),
      Effect.map(({ refreshed_urls }) =>
        withFreshLinks(
          message,
          new Map(refreshed_urls.map((link) => [link.original, link.refreshed])),
        ),
      ),
      Effect.catchCause((cause) =>
        Effect.logWarning("attachment link refresh failed").pipe(
          Effect.annotateLogs({ error: describeError(Cause.squash(cause)).tag }),
          Effect.as(message),
        ),
      ),
    );
  };
};
