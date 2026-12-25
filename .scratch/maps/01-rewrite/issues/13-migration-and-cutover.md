# Migration and cutover

Type: grilling
Status: resolved 2026-12-25
Blocked by: [Discord attachment links in Custom Commands](12-discord-attachment-links.md)

## Question

How does production move from v1 to the rewrite without losing data? [Data model](08-data-model.md) fixed the mapping and the check. Decide:

- the migration script: where it runs, how it reads the stopped Atlas (v1's exact `findOne` for the duplicate groups), and how it writes Turso
- the dry runs: against which copy, how many, and the proof that the check fails on a copy with one changed field
- the switch order: stop v1, take a last snapshot, migrate, check, start v2. Who does each step, and how long the bot is down
- the rollback: what happens when the check fails, or when v2 misbehaves after the start
- the Discord attachment links: [Discord attachment links in Custom Commands](12-discord-attachment-links.md) found every stored link dead and every file still there. Decide whether the texts migrate unchanged, and how the bot gets a fresh link at send time: the undocumented `POST /attachments/refresh-urls`, which dfx lacks, or a fetch of the original message
- after the cutover: tag `v1-final`, replace `master`, shut down Atlas and the v1 host, archive TrashBotAPI, and the order of these steps

## Answer

**Verdict:** v1 and TrashBotAPI are already stopped (both Heroku dynos are off), so Atlas has no writer, and the cutover is two separate events: the **data migration**, early in the build, and the **go-live** on Fly, later. A script in the rewrite repo migrates a fresh snapshot into Turso and checks it. Every fix is forward: there is no rollback to v1. Grilled with Ace, 2026-12-25.

### Facts

- **v1 runs on Heroku**, two apps (bot and TrashBotAPI). Both deploy on a push to `master`, and both dynos are off (Ace, 2026-12-25). Ace deletes both apps after v2 is live.
- **v1 has only global Slash commands:** `nh`, `quote`, `command`, and no Server commands (read-only REST, 2026-12-25, all 5 Servers). v2's first bulk `PUT` replaces them, so the cutover has no step that removes `/nh`.
- **SHA-256 of the 2026-12-25 snapshot:** `quotes.json` `af10ff1484917bf8872d1601f14429fed882fa7aeacf303e22a93074913077d0`, `commands.json` `215ba5e6366c80ca71d14e5bad291745b401415f223e03006f1eb70a821ddda0`.

### The migration script

- **The snapshot records v1's choices, and the migration reads only the snapshot.** The export script (outside the repo, beside `export.mts`) runs v1's exact `findOne({ deleted: false, commandName, guildID })` for each duplicate group and writes the chosen `_id` values into the snapshot. Only the export script talks to Atlas. The migration runs offline and can run again, and the dry runs and the real run read the same input shape.
- **It lives in the rewrite repo, in `scripts/migrate-v1/`.** It imports v2's schema and v2's `name_key` function. A copy of `name_key` could drift from the key that v2 computes at runtime. Its only extra dependency is `bson`; it has no MongoDB driver.
- **One command migrates and then runs the check.** It refuses to write when the target already has rows.
- **A hash guard:** the migration-day export must have the SHA-256 values above. If they differ, something wrote to Atlas, and the migration stops.
- **A commit after the go-live deletes `scripts/migrate-v1/`.** Git keeps its history.

### Dry runs and the proof

- Dry runs, as many as needed, go against a local libSQL file seeded from the 2026-12-25 snapshot.
- One full rehearsal goes against the real production Turso database, which is empty until the migration. It uses a fresh snapshot, and the database is wiped after it. So no Turso copy and no Turso CLI (WSL) are needed.
- **The proof is a test in the suite, not a manual step.** On a copy, it changes one mapped field at a time: Server, number or name, Author or Creator, text, `created_at`, `deleted_at`. In separate cases it removes one row and adds one row. The check must go red on each case, and it prints how many rows it compared (`measurement-discipline` in the global knowledge base).

### The order

1. **The data slice is built:** schema, migration and check, with the proof test green.
2. **The rehearsal** on the empty production database passes, and the database is wiped.
3. **Migration day:** Claude runs the export with the `findOne` choices, the hash guard, `pnpm db:dump`, then migrate-and-check as one command. From this point **Turso is the source of truth**, and dev sessions write to it ([Choose hosting and database](06-hosting-and-database.md)). Later schema changes follow the copy-first rule.
4. **Go-live,** when the build is done. There is no hurry (Ace). Ace merges the rewrite into `master`, and the first deploy creates and starts the Machine ([Deploy pipeline and config](15-deploy-and-config.md); this replaced a separate `fly machine start`). Then Ace and Claude test `!quote`, a Custom Command with an attachment, and a list.

Ace does the outward-facing steps and the steps that need his logins. Claude does the scripted steps. The bot is already down, so there is no downtime window to plan.

- **Rejected: migrate at the end of the build.** Before the migration, dev sessions would write to a throwaway database, and those writes would be lost. With Atlas frozen, an early migration loses nothing.
- **Rejected: a second Discord application for the build period.** v1 is stopped, so nothing collides with the dev bot.

### Rollback

- **A failed check:** nothing starts. Atlas did not change. Fix and run again.
- **v2 misbehaves after the go-live:** fix forward (Ace). There is no reverse migration and no return to v1.

### Discord attachment links

- **The texts migrate unchanged.** So the row-by-row check stays exact.
- **The bot refreshes the link at send time.** When a reply holds a Discord attachment link, the Discord layer first calls `POST /attachments/refresh-urls` through a raw `HttpClient` request, because dfx lacks the endpoint. The call stays inside the Invocation boundary, so handlers never know about it.
- **When the refresh fails,** the bot sends the stored link unchanged and logs a warning.
- **Rejected: a fetch of the original message as a fallback.** It needs a message ID that the data does not have, and it works for only 28 of the 32 links.
- **Rejected: a cache of refreshed links.** Refreshes are rare.
- **Rejected: copy the 21 files into a channel that the bot owns.** That protects against a deleted original message, but it changes 29 texts, and the check would have to map old links to new ones. Accepted risk: a deleted original message breaks its Custom Command.

### Around the go-live

1. Tag `v1-final` on `master` (local, done on 2026-12-25). Ace pushes the tag.
2. The rewrite branch starts from `master`. Its first commit removes the v1 files. The v1 code stays readable through the tag.
3. Ace deletes both Heroku apps and the Atlas cluster, before the rewrite reaches `master`. That removes Heroku's auto-deploy, so a push to `master` never builds v2 on Heroku.
4. The rewrite merges into `master` as a fast-forward. No force-push is needed. This push is the go-live: it deploys and starts the Machine ([Deploy pipeline and config](15-deploy-and-config.md)).
5. Ace archives TrashBotAPI on GitHub.

The snapshot folder `D:/Ace/Work/Personal/Discord/snapshots/` is the permanent archive of v1's data. It includes the 24 deleted Custom Commands and the 22 duplicate rows that do not migrate.

### Consequences for other tickets

- [The build spec](18-build-spec.md): the data slice (schema, migration, check) comes first, because the migration runs as soon as it exists.
- [Dev workflow](14-dev-workflow.md): before the go-live, no production bot runs, so a dev session needs no takeover. The takeover and the hand-back start at the go-live.
- [Deploy pipeline and config](15-deploy-and-config.md): any branch choice works, because the Heroku apps are gone before the rewrite reaches `master`.
- [Logs and error reporting](16-logs-and-errors.md): a failed link refresh is a warning.
