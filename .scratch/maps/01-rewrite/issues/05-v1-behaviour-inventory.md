# v1 behaviour inventory

Type: task (AFK)
Status: open
Blocked by: —

## Question

Write down what every v1 Bot Command does, from the code on `master`, so the Bot Command catalogue is decided against facts. Skip everything `!nh`.

For each Bot Command, in both Invocations (Prefix and Slash):

- the exact trigger: names, aliases, argument parsing (for example `!quote 12` against `!quote some text`)
- what it reads and writes in TrashBotAPI
- the reply: embed fields, error texts
- edge cases and bugs: empty input, a missing mention, a deleted Quote, an unknown number, divide-by-zero in the ratio
- who can run it (today: anyone)

Also:

- Custom Command execution: the `!` fallback, `${…}` parameters, media detection by file extension, the memoize behaviour.
- How deletion works: a Quote is hard-deleted when it is the last number and soft-deleted otherwise; Custom Commands have both kinds too.
- Every user-facing text the bot can send, including help.

Sources: `src/bot/` on `master`, and `../TrashBotAPI/src/` for the persistence side.

This gates the Bot Command catalogue ticket.

## Answer
