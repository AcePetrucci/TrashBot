import { Config, Context, Effect, Schema } from "effect";
import { databaseKind } from "../persistence/Database.ts";

export const DEFAULT_STATUS = "!trash for help";

export class ChannelsRefused extends Schema.TaggedError<ChannelsRefused>()("ChannelsRefused", {}) {
  override get message() {
    return "ALERT_CHANNEL_ID must not equal BACKUP_CHANNEL_ID";
  }
}

const read = Effect.gen(function* () {
  const discordToken = yield* Config.Redacted("DISCORD_TOKEN");
  const databaseUrl = yield* Config.Redacted("DATABASE_URL");
  const kind = yield* databaseKind(databaseUrl);
  const databaseAuthToken =
    kind === "production" ? yield* Config.Redacted("DATABASE_AUTH_TOKEN") : undefined;
  const ownerId = yield* Config.String("OWNER_ID");
  const backupChannelId = yield* Config.String("BACKUP_CHANNEL_ID");
  const alertChannelId = yield* Config.String("ALERT_CHANNEL_ID");

  if (alertChannelId === backupChannelId) {
    return yield* new ChannelsRefused();
  }

  const botStatus = yield* Config.String("BOT_STATUS").pipe(Config.withDefault(DEFAULT_STATUS));
  const logLevel = yield* Config.LogLevel("LOG_LEVEL").pipe(Config.withDefault("Info"));

  return {
    discordToken,
    databaseUrl,
    databaseAuthToken,
    databaseKind: kind,
    ownerId,
    backupChannelId,
    alertChannelId,
    botStatus,
    logLevel,
  };
});

export class AppConfig extends Context.Service<AppConfig, Effect.Success<typeof read>>()(
  "trashbot/config/AppConfig",
) {
  static readonly read = read;
}
