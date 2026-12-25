# Atlas snapshot and data profile

Type: task (AFK)
Status: resolved 2026-12-25
Blocked by: —

## Question

Take a read-only snapshot of the Atlas database `test` (collections `quotes`, `commands`, `serverconfigs`). Then profile the data, so the data model and the migration are designed against the real shape, not the schema files.

Do:

1. Export all three collections to JSON **outside any public path**: not under `.scratch/maps/`. Use a folder in `.git/info/exclude`, or one outside the repo. The export is also the backup before any migration work.
2. Report, per Server: Quote count, deleted-Quote count, Custom Command count, deleted-Custom-Command count.
3. Report anomalies:
   - duplicate or missing Quote Numbers per Server
   - `authorID` equal to `"null"` or empty
   - missing or extra fields, and type mismatches against the v1 schemas
   - Custom Commands with `${…}` parameters
   - Custom Command names that collide with Bot Command names
   - Servers the bot is no longer a member of
   - text longer than Discord's embed limits
4. Record where the export lives and how to reproduce it. Put the counts and anomalies in the Answer, and no Quote text.

Connection: `DB_URI` in `../TrashBotAPI/.env`. On this PC, Node needs the DNS workaround for `mongodb+srv` (it reads `127.0.0.1` as the DNS server): call `dns.setServers(['192.168.15.1'])` first.

This gates the hosting and database ticket and the data model ticket.

## Answer

**Verdict:** The export is complete: 329 Quotes, 207 Custom Commands and 6 server configs, a read-only copy. The data matches the v1 schemas exactly. It has two real problems: 22 duplicate live Custom Command rows, and 10 live Custom Commands with text too long for the v1 embed title.

### Export

- Path: `D:/Ace/Work/Personal/Discord/snapshots/atlas-2026-12-25/`. This folder is outside both git repos.
- Files:

  | File | Bytes | Documents | Contents |
  |---|---|---|---|
  | `quotes.json` | 132,336 | 329 | canonical Extended JSON array |
  | `commands.json` | 96,301 | 207 | canonical Extended JSON array |
  | `serverconfigs.json` | 1,396 | 6 | canonical Extended JSON array |
  | `meta.json` | 2,077 | — | export time, database list, `dbStats`, per-collection `collStats`, indexes |
  | `guilds.json` | 498 | 5 | the Servers the bot is a member of (ID and name), from the Discord REST API |
  | `profile.json` | 10,885 | — | the data profile behind this Answer |

- SHA-256: `quotes.json` `af10ff14…77d0`, `commands.json` `215ba5e6…dda0`, `serverconfigs.json` `568fa3be…db56`.
- Canonical Extended JSON keeps `ObjectId`, `Date` and `Int32` exactly. Read it back with `EJSON.parse(text, { relaxed: false })` from `bson`.
- The snapshot folder also holds the scripts: `export.mts`, `guilds.mts`, `profile.mts`, `details.mts`.
- Reproduce (Node 24; the scripts load `mongodb` 4.17.2 and `bson` 4.7.2 from `TrashBotAPI/node_modules`):
  1. `node --env-file=D:/Ace/Work/Personal/Discord/TrashBotAPI/.env D:/Ace/Work/Personal/Discord/snapshots/atlas-2026-12-25/export.mts <outDir>`. The script calls `dns.setServers(['192.168.15.1'])` itself. It only reads: `find`, `countDocuments`, `listCollections`, `listIndexes`, `dbStats`, `collStats`, `listDatabases`.
  2. `node --env-file=D:/Ace/Work/Personal/Discord/TrashBot/.env …/guilds.mts <outDir>`. It calls `GET /users/@me/guilds` over REST. It does not connect to the gateway.
  3. `node …/profile.mts <outDir>` and `node …/details.mts <outDir>`. These read only the local files.
- The Atlas cluster has three databases: `test`, `admin`, `local`. Only `test` has bot data.

### Per-Server counts

| Server ID | Quotes | Deleted Quotes | Custom Commands | Deleted Custom Commands | Still a member | Max Quote Number |
|---|---|---|---|---|---|---|
| 336539321458884608 | 3 | 0 | 19 | 2 | yes | 3 |
| 393565828974510092 | 119 | 1 | 79 | 8 | yes | 119 |
| 661100045780779048 | 142 | 0 | 56 | 7 | yes | 142 |
| 665701687180263456 | 2 | 2 | 1 | 0 | **no** | 2 |
| 727567587956883620 | 58 | 0 | 35 | 7 | yes | 58 |
| 1002076170994597929 | 5 | 0 | 17 | 0 | yes | 5 |
| **Total** | **329** | **3** | **207** | **24** | 5 of 6 | — |

Every Server in the data has a `serverconfigs` row. The bot is in no Server that has no data.

### Anomalies

- **Duplicate or missing Quote Numbers:** none. Every Server has Quote Numbers 1 to max, with no gap and no duplicate. All are positive `Int32`. One out-of-order insert exists: in Server 661100045780779048, Quote #2 was written after higher numbers (the v1 `createAtIndex` path). So the insert order does not give the Quote Number. Migrate `indexNum` as stored.
- **`authorID` equal to `"null"` or empty:** none in Quotes and none in Custom Commands. Every `authorID` is a 17–20 digit snowflake. The data has 14 distinct Speakers and 7 distinct Creators.
- **Missing or extra fields, type mismatches:** none. See Field shape.
- **Custom Commands with `${…}` parameters:** 13, all live. By Server: 393565828974510092: 7, 661100045780779048: 3, 727567587956883620: 2, 1002076170994597929: 1. Each one has 1 or 2 distinct parameters. All 14 parameter tokens have a correct shape: `${x}` or `${x},` at the start of a word. None is unclosed. None is a media command.
- **Custom Command names that collide with Bot Command names:** none. The check used these names: Prefix `setStatus addcommand dcommand commandlist command quote quoteratio quotelist addquote dquote nh` and Slash `command nh quote`. It found 0 exact matches, 0 case-insensitive matches and 0 names that start with `addcommand` or `dcommand`. v1 routes those prefixes to the Bot Command because it uses `startsWith`.
- **Duplicate live Custom Command names (not in the ticket's list, but it blocks migration):** 9 names in 4 Servers have more than one live row. That makes 22 extra rows. Atlas has no unique index on (`guildID`, `commandName`).
  - 336539321458884608: 1 name with 12 rows. One Creator made all 12, and the texts are all different.
  - 393565828974510092: 5 names, with 4, 3, 2, 2 and 2 rows.
  - 661100045780779048: 1 name with 2 rows.
  - 1002076170994597929: 2 names with 2 rows each.
  - In 4 of the 9 groups, the texts are identical (true copies). In 5 groups, the texts are different.
  - v1 `findOne` returns one row. So the extra rows are not reachable now.
  - The v1 delete (`findOneAndDelete`) removes only one row. So after a delete, the name can still work.
- **Custom Command names that v1 Prefix Invocation cannot reach:** 2 names do not start with a letter, and 5 names contain whitespace. All 7 are deleted. Of the live names, 4 have uppercase letters and 1 has non-ASCII characters. Discord would reject 14 names as Slash command names (lowercase, 1–32 characters, no spaces). This matters only if v2 makes one Slash command for each Custom Command.
- **Servers the bot is no longer a member of:** 1 Server: 665701687180263456. It has 2 Quotes (both deleted), 1 live Custom Command and 1 `serverconfigs` row. The check used `GET /users/@me/guilds` on 2026-12-25. The token in `TrashBot/.env` is for the user `TrashBot`, and its ID equals `CLIENT_ID`, so this is the production application.
- **Text longer than Discord's embed limits:**
  - Quotes: the longest text has 123 characters. The longest rendered `#N: text` has 128 characters. 0 Quotes are over 256 (title), 1024, 4096 or 6000.
  - Custom Commands: the longest text has 701 characters. 0 are over 1024 (field value), 4096 (description) or 6000 (total). The longest `!name: text` line in the list has 711 characters.
  - 20 Custom Command texts are over 256 characters. v1 puts Custom Command text in the embed **title**. 7 of the 20 are media URLs, and v1 sends those as the image, so they work. 13 are not media (10 live). Discord rejects these titles, so these commands fail now. By Server: 336539321458884608: 5, 661100045780779048: 4, 393565828974510092: 2, 727567587956883620: 2.
  - The longest Custom Command name has 84 characters.
- **Deleted rows that do not follow the current v1 rule:** Server 665701687180263456 has its last Quote (#2) soft-deleted. The current v1 code hard-deletes the last Quote. So an older code path made this row. All 24 deleted Custom Commands are older than 2022-02-18. The current v1 code hard-deletes Custom Commands, and it never writes `deleted: true` for them. 15 of the 24 have the same name as a live row in the same Server.

### Field shape

All the documents have all the fields, and each field has one type. Mongoose made the `_id` indexes. Only `serverconfigs.guildID` has an extra index (unique).

| Collection | Field | Actual type (count) | v1 schema |
|---|---|---|---|
| quotes | `_id` | ObjectId (329) | auto |
| quotes | `guildID` | string (329) | String |
| quotes | `authorID` | string (329), the Speaker | String |
| quotes | `quote` | string (329) | String |
| quotes | `deleted` | boolean (329): 326 false, 3 true | Boolean |
| quotes | `indexNum` | Int32 (329), the Quote Number | Number |
| quotes | `createdAt` | Date (329) | Date, default now |
| quotes | `__v` | Int32 (329), always 0 | Mongoose version key |
| commands | `_id` | ObjectId (207) | auto |
| commands | `guildID` | string (207) | String |
| commands | `authorID` | string (207), the Creator | String |
| commands | `commandName` | string (207) | String |
| commands | `commandText` | string (207) | String |
| commands | `deleted` | boolean (207): 183 false, 24 true | Boolean |
| commands | `createdAt` | Date (207) | Date, default now |
| commands | `__v` | Int32 (207), always 0 | Mongoose version key |
| serverconfigs | `_id`, `guildID`, `nhenDisable`, `nhenTimer`, `__v` | ObjectId, string, boolean, Int32, Int32 (6 each) | matches |

There are 0 missing fields and 0 extra fields. All `guildID` values are snowflakes. `createdAt` is within 1 day of the `_id` timestamp on every row. All 6 `serverconfigs` rows have `nhenDisable: true` and `nhenTimer: 86400000`. They hold only `!nh` data, so dropping them loses nothing.

### Facts for the data model

- **Size:** 542 documents. The data size is 119,765 bytes (about 117 KiB). Storage is 180 KiB and the indexes are 136 KiB. The three export files are about 230 KB. Any free database tier holds this many times over.
- **Time range:** Quotes are from 2020-01-31 to 2026-12-08. Custom Commands are from 2020-07-02 to 2026-10-02. The bot is still in use.
- **Max Quote Number:** 142, in Server 661100045780779048. The Quote Number is dense per Server (no gaps now). The schema does not enforce it to be unique.
- **How v1 marks a deletion:**
  - Quotes: `deleted: true` keeps the row and its text. v1 shows it as `#N: [REDACTED]`. The current v1 code hard-deletes the Quote with the highest number, so that Quote Number can be used again. All 3 deleted Quotes still have their text.
  - Custom Commands: the current v1 code hard-deletes one row. The 24 `deleted: true` rows come from code before 2022, and they still have their text.
  - v2 needs one rule for both, so that migrated soft-deleted rows and new deletions are the same thing.
- **Uniqueness the source does not enforce:** (Server, Quote Number) and (Server, Custom Command name). The first has no violations. The second has 22 extra live rows. The migration must decide how to handle them before a "counts match" check can pass: keep all of them, merge them, or mark them.
- **Custom Command content:**
  - 96 Custom Commands are a bare URL. 66 of these end in a media extension (v1 shows them as an image). 30 have no media extension (for example tenor.com or youtube.com links), and v1 shows them as title text.
  - 32 texts are Discord attachment URLs (29 live). 3 of them have signed `ex=` parameters, and signed links expire. Discord now signs attachment links, so the unsigned links can also stop working. A v2 test must check this; this ticket did not check it.
  - 14 Custom Command texts have newlines.
- **Quote content:** 6 Quotes have user mentions (`<@id>`) and 1 has a custom emoji. These hold user IDs inside the text. 0 Quotes have newlines. 3 Quotes have whitespace at the start or end.
- **Case:** v1 matches Custom Command names with case. No two live names in a Server differ only by case. So v2 can match names without case and lose nothing.
- **Fields to drop:** `__v` (always 0) and the whole `serverconfigs` collection. The Mongo `_id` has no meaning outside Mongo. The timestamp in it equals `createdAt`.
