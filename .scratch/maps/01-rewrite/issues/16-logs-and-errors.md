# Logs and error reporting

Type: grilling
Status: open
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
