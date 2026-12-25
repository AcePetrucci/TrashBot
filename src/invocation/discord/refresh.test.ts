import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, Redacted } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { makeRefresher } from "./refresh.ts";

const stored = "https://cdn.discordapp.com/attachments/1/2/dance.gif";
const fresh = `${stored}?ex=a&is=b&hm=c`;
const token = Redacted.make("token");

const answering = (status: number, body: unknown) =>
  HttpClient.make((request) =>
    Effect.succeed(
      HttpClientResponse.fromWeb(request, new Response(JSON.stringify(body), { status })),
    ),
  );

describe("makeRefresher", () => {
  it.effect("sends the fresh link", () =>
    Effect.gen(function* () {
      const refresh = makeRefresher(
        answering(200, { refreshed_urls: [{ original: stored, refreshed: fresh }] }),
        "https://discord.example/api/v10",
        token,
      );

      assert.deepStrictEqual(yield* refresh({ content: stored }), {
        content: fresh,
        embeds: undefined,
      });
    }),
  );

  it.effect("sends the stored link when the endpoint fails", () =>
    Effect.gen(function* () {
      const refresh = makeRefresher(answering(500, {}), "https://discord.example", token);
      const message = { embeds: [{ imageUrl: stored }] };

      assert.strictEqual((yield* refresh(message)).embeds?.[0]?.imageUrl, stored);
    }),
  );

  it.effect("sends the stored link when the endpoint does not answer within 2 seconds", () =>
    Effect.gen(function* () {
      const refresh = makeRefresher(
        HttpClient.make(() => Effect.never),
        "https://discord.example",
        token,
      );
      const fiber = yield* Effect.forkChild(refresh({ content: stored }));

      yield* TestClock.adjust("2 seconds");
      const sent = yield* Fiber.join(fiber);

      assert.strictEqual(sent.content, stored);
    }),
  );

  it.effect("makes no call for a message without attachment links", () =>
    Effect.gen(function* () {
      const refresh = makeRefresher(
        HttpClient.make(() => Effect.die("no call expected")),
        "https://discord.example",
        token,
      );

      assert.deepStrictEqual(yield* refresh({ content: "plain" }), { content: "plain" });
    }),
  );
});
