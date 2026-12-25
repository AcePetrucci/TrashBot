# Migration and cutover

Type: grilling
Status: open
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
