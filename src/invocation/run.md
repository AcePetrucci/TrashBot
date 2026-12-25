# run

`runInvocation` is the one path every Invocation (Prefix, Slash) and every button click takes.
Handlers never see the kind: each kind has its `Transport`, and an unexpected error goes through
`Transport.unexpected`, which on a click posts a new public message instead of editing the list.

- **`isInvocation` runs first:** a `!word` that names no Custom Command is not an Invocation, so
  it gets no reply, no log line, and on a copy no maintenance reply. When the lookup itself fails,
  the `!word` is treated as normal chat and a warning is logged: during a database outage the bot
  stays quiet on chat instead of alerting on every `!lol`.
- **Then the copy rule,** before the Slash defer: a public `deferReply` cannot become ephemeral,
  so the maintenance reply has to be the first response.
- **Expected errors are `ExpectedError` failures that carry their reply.** The runner sends the
  reply and logs `outcome="expected error"`. Every other failure is unexpected: the member sees
  only the ref, the cause goes to the log at `Error`, and the alert carries the error tag and the
  first line of its message.
- **Members are memoized inside one Invocation only** (`Effect.cached` per user id), as the spec
  rules. Nothing is cached across Invocations.
- **The log line holds ids, never user text.** `run.test.ts` sends a sentinel into a failing read
  and into a failing write (`!addquote`), and checks every log line and the alert; another test
  proves the capture sees text that does reach a log line.
