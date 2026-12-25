# Project tooling and tests

Type: grilling
Status: open
Blocked by: —

## Question

What does the project stand on, and how is it tested? Decide:

- the Node version (and how Fly and Ace's PC are kept on it), pnpm, the `tsconfig` options, and lint and format
- the test runner (for example `@effect/vitest`) and how the tests get their layers: a test Invocation service, and persistence on an in-memory or file libSQL
- what the tests must cover: the Prefix parse rules and the parameter rule of [Bot Command catalogue](11-bot-command-catalogue.md) as table tests, the Quote Number and delete rules of [Data model](08-data-model.md), and the migration check
- what runs before a commit and what runs in CI

## Answer
