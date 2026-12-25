# Data model

Type: grilling
Status: resolved 2026-12-25
Blocked by: [Atlas snapshot and data profile](04-atlas-snapshot.md), [Choose hosting and database](06-hosting-and-database.md)

## Question

What are the tables for Quotes and Custom Commands in Turso (libSQL, SQLite dialect)?

Decide:

- How a Quote Number is allocated without a race, and whether numbers are ever reused.
- What deleting a Quote means. v1 hard-deletes the last number and soft-deletes the rest, which shows `#12: [REDACTED]`.
- What deleting a Custom Command means, and whether a deleted name can be made again.
- Uniqueness rules: a Custom Command name per Server, a Quote Number per Server.
- How the migration maps each v1 field, including the anomalies the snapshot finds.
- What to do with the 22 extra live Custom Command rows: 9 names have more than one live row in one Server ([Atlas snapshot and data profile](04-atlas-snapshot.md)). Keep, merge or mark them; the per-Server count check depends on it.
- One deletion rule for Quotes and Custom Commands, so that migrated `deleted: true` rows and new deletions mean the same thing.
- Whether Custom Command names match without case. The data allows it: no two live names in a Server differ only by case.

## Answer

**Verdict:** Two tables, `quotes` and `custom_commands`, and no Server table. Quotes are soft-deleted, except the highest live Quote Number, which is removed so its number can be used again. Custom Commands are hard-deleted. Custom Command names match without case, one per Server. The migration keeps the duplicate row that v1 shows today, and its check compares every row, not only the counts. Settled with Ace, 2026-12-25.

### Tables

```sql
quotes (
  id          INTEGER PRIMARY KEY,
  server_id   TEXT NOT NULL,
  number      INTEGER NOT NULL,
  speaker_id  TEXT NOT NULL,
  text        TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  deleted_at  TEXT,
  UNIQUE (server_id, number)
)

custom_commands (
  id          INTEGER PRIMARY KEY,
  server_id   TEXT NOT NULL,
  name        TEXT NOT NULL,
  name_key    TEXT NOT NULL,
  creator_id  TEXT NOT NULL,
  text        TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  UNIQUE (server_id, name_key)
)
```

- **No `servers` table.** Each row carries `server_id`. The Server name comes from the Discord cache ([Choose the Discord layer](07-discord-layer.md)). A table that holds only IDs that Discord owns would be a second source of truth for nothing.
- **Column names use the glossary words** (`number`, `speaker_id`, `creator_id`), not v1's `indexNum` or `authorID`. v1's `authorID` meant two different things.
- **Snowflakes are `TEXT`.** They are larger than 2^53, so a JS `number` corrupts them.
- **Timestamps are ISO 8601 UTC `TEXT`.** They are easy to read in the Turso dashboard, which is an inspection criterion of the map, and they sort correctly as text.

### Quote Number

- The next number is `max(number) + 1` over **all** rows of the Server, soft-deleted rows too, so a soft-deleted Quote's number is never reused. One `INSERT … SELECT` statement allocates it. SQLite runs one write at a time, so the statement is atomic, and `UNIQUE (server_id, number)` makes any race fail with an error, not a duplicate. This fixes B13.
- **Rejected: numbers are never reused.** Ace: a member can add a Quote with a typo and delete it at once. With no reuse, that typo leaves a permanent gap. Reuse can happen only for the newest Quote, and only until the next add.

### Deleting

- **A Quote:**
  - A delete of the highest number, when that Quote is live, removes the row. The number is free again. This delete cannot be undone, and that is acceptable: its purpose is to fix a typo, which the member re-adds at once.
  - A delete of any other live Quote sets `deleted_at`. The text stays in the database. A deleted Quote's text is never shown, never matches a search and never counts in the ratio. This fixes B04, B07 and B11. Only Ace can restore a deleted Quote, by hand in the database.
  - A delete of a Quote that is already deleted replies "already deleted" and changes nothing. This fixes B14.
  - One statement or one transaction chooses between remove and soft delete. Without it, an add between the read and the delete leaves a permanent hole.
- **A Custom Command** is hard-deleted. Ace: a history of removed Custom Commands has no use, and those old rows are the cause of the duplicate names. A deleted name is free at once.
- **Rejected:** one soft-delete rule for both (Claude's recommendation, so that any member's delete can be undone). The two kinds of data have different needs: a deleted Quote keeps its number, and a Custom Command has no number to keep.

### Custom Command names

- `name` stores the name as the member typed it, for display. `name_key` is `name.normalize("NFC").toLowerCase()`, which code computes because SQLite's `COLLATE NOCASE` folds ASCII only. Lookup and uniqueness use `name_key`, so `!Dance` finds `dance`.
- `UNIQUE (server_id, name_key)` allows one Custom Command per name per Server. So the [Bot Command catalogue](11-bot-command-catalogue.md) ticket can no longer choose "add a second row" for a name that exists. It chooses between refuse and overwrite.
- The data allows this: no two live names in a Server differ only by case, and every duplicate group in the snapshot has names with the same case.

### Migration mapping

| v1 field | v2 column | Rule |
|---|---|---|
| quotes `guildID` | `server_id` | as stored |
| quotes `indexNum` | `number` | as stored. Insert order is not number order. |
| quotes `authorID` | `speaker_id` | as stored |
| quotes `quote` | `text` | as stored. The 3 Quotes with whitespace at the start or end keep it. |
| quotes `createdAt` | `created_at` | ISO 8601 UTC |
| quotes `deleted` | `deleted_at` | `false` → `NULL`. `true` → the cutover time. v1 never stored when a Quote was deleted, so this value is an upper bound, not a made-up date. |
| commands `guildID` | `server_id` | as stored |
| commands `commandName` | `name`, `name_key` | as stored, plus the computed key |
| commands `authorID` | `creator_id` | as stored |
| commands `commandText` | `text` | as stored |
| commands `createdAt` | `created_at` | ISO 8601 UTC |
| `_id`, `__v`, `serverconfigs` | — | dropped |

- **All Quotes migrate**: 329 rows, 3 of them soft-deleted. The soft-deleted #2 in Server `665701687180263456` was the highest number in v1. It migrates soft-deleted and keeps its number, because a delete of a deleted Quote changes nothing.
- **The 24 `deleted: true` Custom Commands do not migrate.** With hard delete, they have no meaning in v2. They stay in the snapshot only. The charting rule "every Custom Command" means every live one.
- **The 22 extra duplicate rows do not migrate.** For each of the 9 duplicate groups, the migration keeps the row that v1 shows today. The migration script runs v1's exact query, `findOne({ deleted: false, commandName, guildID })`, against the stopped Atlas at cutover. Members see no change. The other rows stay in the snapshot. 5 of the 9 groups have different texts, so the rows cannot be merged.
  - **Rejected: keep the oldest row.** A read-only check on 2026-12-25 found that v1 shows the oldest row in 7 of the 9 groups. In one of the other two groups the texts are identical. In the other, 2 rows in Server `661100045780779048` with different texts, v1 shows the newer row. So "keep the oldest" would change one reply.
  - **Rejected: keep the newest row.** A member who made the second row has seen the first row's reply ever since and kept on using it.

### Migration check

"Migration complete" means that both checks pass:

1. **Per-Server counts.**

   | Server ID | Quotes | Deleted Quotes | Custom Commands |
   |---|---|---|---|
   | 336539321458884608 | 3 | 0 | 6 |
   | 393565828974510092 | 119 | 1 | 63 |
   | 661100045780779048 | 142 | 0 | 48 |
   | 665701687180263456 | 2 | 2 | 1 |
   | 727567587956883620 | 58 | 0 | 28 |
   | 1002076170994597929 | 5 | 0 | 15 |
   | **Total** | **329** | **3** | **161** |

   The Custom Command counts are the source's live rows minus the 22 extra duplicates. These are the 2026-12-25 numbers. The check takes them from the source at cutover, not from this table.
2. **Row by row.** Each migrated row equals its source row in every mapped field: Server, number or name, Speaker or Creator, text and `createdAt`. A count check passes even when every text goes to the wrong field.

The check must first fail on a copy with one field changed. Only then is its green result trusted (`measurement-discipline` in the global knowledge base).
