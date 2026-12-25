# Logs and error reporting

Type: grilling
Status: resolved 2026-12-25
Blocked by: —

## Question

v1 swallows every error and logs nothing (B02 in [v1 behaviour inventory](05-v1-behaviour-inventory.md)). How does the rewrite make failures visible? Decide:

- where logs go: Fly's log stream only, or a free log sink as well, and how long they are kept
- what each log line holds: the Invocation, the Server, the Bot Command, the cause. What it must never hold (Quote words, which are private)
- whether an unexpected error alerts Ace, and how: a post in a private Discord channel, a DM, or nothing
- what a member sees on an unexpected error. [Bot Command catalogue](11-bot-command-catalogue.md) locked the texts for expected errors only
- how the bot reports a failed Slash registration, a gateway reconnect loop and a failed weekly dump. A failed attachment-link refresh is a warning, and the bot then sends the stored link ([Migration and cutover](13-migration-and-cutover.md))
- how the bot reports a start-up refusal on a schema mismatch, and how the `pnpm dev` wrapper reports a failed hand-back ([Dev workflow](14-dev-workflow.md))

## Answer

Resolved with Ace, 2026-12-25 (grilling, two rounds; every recommendation accepted).

**Verdict:** Fly's 7-day log stream is the only log store. What matters also goes as an alert to a private Discord channel, deduped on that channel's last message. A member sees a generic error with a ref that leads to the log line. The bot refuses to start when the gateway cannot connect, because dfx would otherwise retry forever without a trace.

### Facts found (2026-12-25)

- **Fly has no built-in alerting** ("Fly.io doesn't include built-in alerting on metrics", https://docs.fly.io/monitoring/metrics). A crash or OOM email is **unverified**: community threads only. Log search keeps 7 days (https://docs.fly.io/monitoring/logging-overview).
- **Shipping logs needs a separate app**, `fly-log-shipper`, reading NATS; it "can occasionally stop shipping logs without exiting" (https://docs.fly.io/monitoring/exporting-logs). A second 256 MB Machine is another $2.19, about $4.38 together (https://docs.fly.io/about/pricing).
- **dfx 1.1.2 never fails on a fatal close.** Every close, 4004 and 4014 included, becomes a `SocketCloseError`; `DiscordWS.ts` logs it at `Debug` and reconnects forever, at most 10 s apart. A failed `GET /gateway/bot` is swallowed with no log (`Sharder.ts:34`). No public reconnect hook; `DiscordGateway.fromDispatch("READY" | "RESUMED")` shows when a connection is up. Discord marks 4004 and 4010–4014 Reconnect=false (https://docs.discord.com/developers/topics/opcodes-and-status-codes).
- **REST needs no gateway:** `POST /channels/{id}/messages` and `GET /channels/{id}/messages?limit=1` work with the token alone; intents do not affect HTTP (`developers/events/gateway.mdx:485` in Discord's docs repo).
- **SQL errors hold no parameters.** `SqlError` reasons carry `cause`, `message`, `operation` only; `@effect/sql-libsql` 4.2.2 sets fixed messages (`src/LibsqlClient.ts:225`). `@libsql/client` 0.18.0 builds `${code}: ${message}` from the server text and adds neither SQL nor args. Whether Turso's own text repeats a value is **unverified**.
- **Effect 4.2.2 `Logger`:** the default logger prints local time with no date and annotations as a Node object, with no TTY check. `Logger.consoleLogFmt`, `consoleJson`, `consoleStructured` and `consolePretty` exist; `Logger.layer([...])` replaces the set. `References.MinimumLogLevel` defaults to `Info`; `Config.LogLevel` reads a level.

### Logs

- **Fly's log stream only, 7 days.** No sink: a shipper is a second Machine (the cost cliff), and an HTTP sink is a new account and secret. The alert channel is the long record.
- **Format:** `Logger.layer([Logger.consoleLogFmt])`, one `key=value` line per entry; Fly adds the timestamp.
- **Level:** optional `LOG_LEVEL` (`Config.LogLevel`), default `Info`. `Debug` shows dfx's reconnect causes; set it in `.env`, or in `fly.toml` and push.
- **One `Info` line per Invocation or button click** when it ends: kind (Prefix, Slash, button), Server id, sender id, Bot Command name, outcome (ok, expected error, unexpected error), duration, ref. An unexpected error also logs its cause at `Error`, unchanged.
- **Never in a log or an alert:** message content, Quote or Custom Command text, Slash option values, display names. Ids are allowed; the logs are private to the Fly account.
- **Gateway:** `READY` and `RESUMED` log at `Info`. Reconnects get no alert: dfx gives no hook, and an outage that breaks the gateway usually blocks the alert too.

### Alerts

- **Channel:** a new private channel, `ALERT_CHANNEL_ID`, plain config in `fly.toml [env]`. Not the backup channel: the dump catch-up reads its last message, so an alert there would hide the last dump. Not a DM.
- **Four causes alert:** an unexpected error in an Invocation or a click; a failed Slash registration; a failed weekly dump or catch-up; a start-up refusal. A failed attachment-link refresh stays a log warning.
- **Content:** the log line's fields (alert key, ref, Server id, Bot Command name), plus the error tag and the first line of its message.
- **Dedupe:** before a post, the bot reads the channel's last message and skips when it holds the same alert key (for example `refusal:schema`, `invocation:SqlError`) and is under 1 hour old. The channel is the record, as with the dump catch-up, so the dedupe also holds across restarts. No in-memory state.
- **On a copy,** alerts only log. A dev bot on the production database posts as production does.

### What a member sees

A public reply, as every reply: `Something went wrong. Try again later. (ref k3f9a)`. The ref is a short random id, also in the log line and the alert, so `fly logs | grep k3f9a` finds the cause. The cause never reaches the member. Expected errors keep the texts of [Bot Command catalogue](11-bot-command-catalogue.md).

### Start-up

- **Order:** config, schema check, pre-flight, gateway. It extends the order of [Deploy pipeline and config](15-deploy-and-config.md).
- **Pre-flight:** `GET /users/@me` (a 401 is a bad token: log and exit 1, no alert possible) and `GET /applications/@me` (the `GATEWAY_MESSAGE_CONTENT` or `GATEWAY_MESSAGE_CONTENT_LIMITED` flag bit missing is a refusal with an alert). These name the two likeliest causes exactly.
- **READY deadline:** no `READY` within 2 minutes is a refusal: alert through REST, log, exit 1. It catches every cause that dfx hides. Fly's `on-failure` allows 10 retries within 5 minutes, so a 2-minute failure retries for as long as the fault lasts; the dedupe makes that one alert an hour, which is right during a Discord outage.
- **A refusal posts through REST before exit.** A bad token or a bad `ALERT_CHANNEL_ID` cannot post; that refusal shows only in Fly's logs.

### `pnpm dev`

A failed hand-back prints a clear error with the `pnpm prod:start` command and exits non-zero. No Discord post: Ace is at the terminal.

`GLOSSARY.md` is unchanged: alerts and logs are operations, not domain terms. No ADR: each choice is cheap to reverse.

### Consequences for other tickets

- [Project tooling and tests](17-tooling-and-tests.md): tests for the dedupe rule, the READY deadline, the pre-flight checks, the copy rule for alerts, and the sentinel test: a sentinel text sent into a write that fails appears in no log line and no alert.
- [The build spec](18-build-spec.md): an alert service and the logger layer, with `ALERT_CHANNEL_ID` and `LOG_LEVEL` in the config list and the pre-flight and READY deadline in the start order.
