# Deploy pipeline and config

Type: grilling
Status: open
Blocked by: —

## Question

How does a `git push` become a running bot on Fly.io, and where does its config live? Settled: Slash commands register on every start ([Choose the Discord layer](07-discord-layer.md)), so the deploy has no registration step. Decide:

- the pipeline: GitHub Actions with `flyctl deploy`, or another trigger. Which branch deploys, and what must pass first (type check, tests)
- the secrets: the Discord token, the Turso URL and token. Fly secrets in production, `.env` locally, and nothing in the repo
- the config shape: the status text (default `!trash for help`, [Bot Command catalogue](11-bot-command-catalogue.md)), the backup channel ID, and anything else that differs between dev and production. How the bot validates it on start
- where the weekly SQL dump runs: inside the bot process on a schedule, or as a separate scheduled job ([Choose hosting and database](06-hosting-and-database.md))

## Answer
