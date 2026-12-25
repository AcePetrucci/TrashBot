# Project tooling and tests

Type: grilling
Status: open
Blocked by: —

## Question

What does the project stand on, and how is it tested? Decide:

- the Node version (and how Fly and Ace's PC are kept on it), pnpm, the `tsconfig` options, and lint and format
- the test runner (for example `@effect/vitest`) and how the tests get their layers: a test Invocation service, and persistence on an in-memory or file libSQL
- the watcher that the `pnpm dev` wrapper runs the bot under ([Dev workflow](14-dev-workflow.md))
- what the tests must cover: the Prefix parse rules and the parameter rule of [Bot Command catalogue](11-bot-command-catalogue.md) as table tests, the Quote Number and delete rules of [Data model](08-data-model.md), the migration check, and the start-up schema check and the owner-only rule on a copy ([Dev workflow](14-dev-workflow.md))
- the tests that [Logs and error reporting](16-logs-and-errors.md) asks for: the alert dedupe, the READY deadline, the pre-flight checks, the copy rule for alerts, and the sentinel test for user text in logs
- what runs before a commit and what runs in CI

## Answer
