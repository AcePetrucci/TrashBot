import { assert, describe, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";
import { databaseKind } from "./Database.ts";

describe("databaseKind", () => {
  it.effect.each([
    { url: "file:D:/snapshots/trashbot-copy.db", kind: "copy" },
    { url: "file::memory:", kind: "copy" },
    { url: "libsql://example.turso.io", kind: "production" },
  ])("reads $url as $kind", ({ url, kind }) =>
    Effect.gen(function* () {
      assert.strictEqual(yield* databaseKind(Redacted.make(url)), kind);
    }),
  );

  it.effect.each([
    "https://trashbot.turso.io",
    "http://localhost:8080",
    "wss://trashbot.turso.io",
    "libsql:trashbot",
    "D:/snapshots/trashbot-copy.db",
    "",
  ])("refuses %s", (url) =>
    Effect.gen(function* () {
      const refused = yield* databaseKind(Redacted.make(url)).pipe(Effect.flip);
      assert.strictEqual(refused._tag, "DatabaseUrlRefused");
    }),
  );
});
