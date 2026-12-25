# run

`runInvocation` is the one path every Invocation and, later, every button click takes, for both
Prefix and Slash. Handlers never see the Invocation kind.

- **The copy rule runs first,** before the Slash defer: a public `deferReply` cannot become
  ephemeral, so the maintenance reply has to be the first response.
- **Expected errors are `ExpectedError` failures that carry their reply.** The runner sends the
  reply and logs `outcome="expected error"`. Every other failure is unexpected: the member sees
  only the ref, the cause goes to the log at `Error`, and the alert carries the error tag and the
  first line of its message.
- **Members are memoized inside one Invocation only** (`Effect.cached` per user id), as the spec
  rules. Nothing is cached across Invocations.
- **The log line holds ids, never user text.** `run.test.ts` sends a sentinel into a failing read
  and into a failing write (`!addquote`), and checks every log line and the alert; another test
  proves the capture sees text that does reach a log line.
