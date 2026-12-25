import { assert, describe, it } from "@effect/vitest";
import { ConfigProvider, Effect, Redacted } from "effect";
import { AppConfig } from "./AppConfig.ts";

const base = {
  DISCORD_TOKEN: "token",
  DATABASE_URL: "file:copy.db",
  OWNER_ID: "300000000000000001",
  BACKUP_CHANNEL_ID: "400000000000000002",
  ALERT_CHANNEL_ID: "400000000000000001",
};

const read = (env: Record<string, string>) =>
  AppConfig.read.pipe(Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown(env))));

describe("AppConfig", () => {
  it.effect("reads a copy without a database token, with the defaults", () =>
    Effect.gen(function* () {
      const config = yield* read(base);

      assert.strictEqual(config.databaseKind, "copy");
      assert.isUndefined(config.databaseAuthToken);
      assert.strictEqual(config.botStatus, "!trash for help");
      assert.strictEqual(config.logLevel, "Info");
    }),
  );

  it.effect("needs DATABASE_AUTH_TOKEN for production", () =>
    Effect.gen(function* () {
      const env = { ...base, DATABASE_URL: "libsql://example.turso.io" };
      const refused = yield* read(env).pipe(Effect.flip);
      const config = yield* read({ ...env, DATABASE_AUTH_TOKEN: "secret" });

      assert.strictEqual(refused._tag, "ConfigError");
      assert.strictEqual(config.databaseKind, "production");
      assert.strictEqual(Redacted.value(config.databaseAuthToken ?? Redacted.make("")), "secret");
    }),
  );

  it.effect("refuses another DATABASE_URL scheme", () =>
    Effect.gen(function* () {
      const refused = yield* read({ ...base, DATABASE_URL: "https://example.turso.io" }).pipe(
        Effect.flip,
      );

      assert.strictEqual(refused._tag, "DatabaseUrlRefused");
    }),
  );

  it.effect("refuses an alert channel equal to the backup channel", () =>
    Effect.gen(function* () {
      const refused = yield* read({ ...base, ALERT_CHANNEL_ID: base.BACKUP_CHANNEL_ID }).pipe(
        Effect.flip,
      );

      assert.strictEqual(refused._tag, "ChannelsRefused");
    }),
  );
});
