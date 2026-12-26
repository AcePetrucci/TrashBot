# Bot Command catalogue

Type: grilling
Status: resolved 2026-12-25
Blocked by: [v1 behaviour inventory](05-v1-behaviour-inventory.md), [Who may do what](09-permissions.md)

## Question

What is the exact list of Bot Commands in the rewrite, for each Invocation? Lock:

- the names and aliases per Invocation (Prefix `!…`, Slash `/… …`)
- argument parsing, for example a number against free text after `!quote`
- the replies and error texts
- which v1 quirks stay and which go, including the `${…}` parameters of Custom Commands and media detection
- what help shows, and under which trigger
- ~~what happens when a member adds a Custom Command name that already exists in the Server~~ **Settled (Ace, 2026-12-25): refuse.** The reply says that the Custom Command already exists. The match ignores case, as [Data model](08-data-model.md) rules, so `!addcommand Dance` is refused when `dance` exists. Two adds at the same time get the same reply: the unique index rejects the second one. To change a text, a member deletes the Custom Command and adds it again. This ticket still locks the exact reply text and whether it names the existing Custom Command's Creator.
- where Custom Command text goes in the reply: v1 puts it in the embed title (256 characters), so 10 live Custom Commands fail today ([Atlas snapshot and data profile](04-atlas-snapshot.md))
- the list texts that [How members browse lists](10-list-browsing.md) left open: the empty reply, the footer, the Export file header, the cut marker and its length, the line format, and how a soft-deleted Quote and a member who left show in the list
- whether a reply shows the Server name, as v1 did, and whether the bot ignores messages from other bots (moved here from [Choose the Discord layer](07-discord-layer.md), which settled where the Server name comes from)

## Answer

Resolved with Ace, 2026-12-25 (grilling, four rounds).

**Verdict:** The rewrite keeps every v1 Bot Command and its names, adds `!delquote`, `!delcommand` and a general help under `!trash` and `/trash`, and fixes the parse bugs. Quotes and Custom Commands reply as embeds. `[REDACTED]` shows exactly as in v1. **Author** replaces Speaker in the glossary and in the code.

Bug IDs (`B01`…) are from [v1 behaviour inventory](05-v1-behaviour-inventory.md). The data facts are from the snapshot (counts only): 183 live Custom Commands; names at most 14 characters, all starting with an ASCII letter, 5 ending in `?`, 1 with a broken `�`; a live Custom Command `help` in Server `1002076170994597929` and none named `trash`; 87 texts that are one URL only; 13 texts with `${…}`; the longest Quote has 123 characters.

### Vocabulary

- **Author** (who said a Quote) replaces Speaker. **Creator** is the member who made a Quote or a Custom Command; the bot records it for Custom Commands only. Ace: "Author" is the end users' word. The column `speaker_id` becomes `author_id` ([Data model](08-data-model.md)). The Invocation service calls the poster of a message `sender`, because Discord's `message.author` is the Creator, not the Author.
- **Rejected: record a Quote's Creator.** The 329 migrated Quotes would have none, and the map rules it out of scope. A later effort can add a nullable `creator_id`.

### Catalogue

| Bot Command | Prefix | Slash |
|---|---|---|
| Random Quote | `!quote` | `/quote random` |
| Quote by Quote Number | `!quote 12`, `!quote #12` | `/quote search-by-index number:` |
| Quote by text | `!quote <words>` | `/quote search-by-text text:` |
| Quote list | `!quotelist` | `/quote list` |
| Quote ratio | `!quoteratio [@member]` | `/quote ratio [author:]` |
| Add Quote | `!addquote <words> - @author` | `/quote add text: author:` |
| Delete Quote | `!dquote 12`, `!delquote 12` | `/quote delete number:` |
| Run a Custom Command | `!<name> [values]` | `/command get name: [args:]` |
| Add Custom Command | `!addcommand <name> - <text>` | `/command add name: text:` |
| Delete Custom Command | `!dcommand <name>`, `!delcommand <name>` | `/command delete name:` |
| Custom Command list | `!commandlist` | `/command list` |
| Help | `!trash`, and `-h` after any Bot Command name | `/trash` |

- **Gone:** `!setStatus` ([Who may do what](09-permissions.md)), the four per-area help embeds.
- **Slash options** use glossary words: `quote-index` → `number`, `quote-text` → `text`, `quote-author` → `author`, `params` → `args`. The subcommand names stay. `number` sets `min_value: 1`. `name` sets `max_length: 32`. `text` sets 4000 (Quote) or 4096 (Custom Command).
- **Help is `!trash`**, not `!help`: the status has advertised `!trash` for years, and `!help` would hide Server `1002076170994597929`'s own `help` Custom Command. `-h` matches only as the exact token after a Bot Command name, so `!quote -hello` is a search.

### Prefix parsing

- **Gate:** the message starts with `!` and a letter of any script. v1 accepted ASCII letters only.
- **Ignored:** every message from a bot or a webhook (`author.bot`, or `webhook_id` set). This also stops reply loops between bots.
- **Bot Command names** match without case, and any whitespace (a newline too) ends the name. This fixes `!Quote` and `!quote\nhi`, which fell through to the Custom Command lookup.
- **`!quote`:** no argument → random. `12` or `#12` → that Quote Number. Anything else → a search: a literal substring (no regex), case-insensitive with Unicode folding, over live Quotes, one random match shown. This fixes B05 and B06. v1 accepted `0x1F`, `1e2` and `Infinity` as numbers.
- **`!addquote`:** the bot splits at the last ` - `, and the part after it must be exactly one mention, which is the Author. Without it, the add is refused with the usage text. There is no fallback to the sender. Multi-line words are allowed. This fixes B12.
- **`!dquote` / `!delquote`:** `12` or `#12`. Anything else, or nothing, gets the usage text.
- **`!addcommand`:** the name is the first token. The text is everything after the first ` - `, newlines included. This fixes B16, B17 and B18.
- **Name rule:** 1–32 characters, a letter (any script) first, no whitespace, no `!`. A Bot Command name or alias is refused. All 183 live names pass. The broken `�` name migrates as stored.
- **`!dcommand` / `!delcommand`:** one name, matched without case.
- **`!quoteratio`** with no mention shows the sender's ratio. The Slash `author` option is optional and defaults to the sender.
- **Unknown `!word`:** no reply. This fixes B26. Slash `/command get` with an unknown name gets the error, because the member asked the bot directly.

### Parameters `${…}`

A placeholder is `${…}` anywhere in the text, joined to other characters or not. Placeholders fill in the order of first use, and a name used twice gets one value. With one placeholder, the whole rest of the message is the value. With more than one, the values are comma-separated and trimmed. Slash `args` uses the same rule. Missing values get the usage text. Extra values are ignored. This fixes B27–B30.

| Text | Input | Reply |
|---|---|---|
| `${banned} has been banned` | `!ban Ann, Bob` | `Ann, Bob has been banned` |
| `${banned} has been banned` | `!ban` | Use `!ban <banned>`. |
| `${who} slaps ${target}` | `!slap Big John, Ann` | `Big John slaps Ann` |
| `${who} slaps ${target}` | `!slap Ann` | Use `!slap <who>, <target>`. |
| `Hi ${who}! Bye ${who}.` | `!x Ann` | `Hi Ann! Bye Ann.` |
| `${a}, ${b}` | `/command get name:x args:1, 2` | `1, 2` |

### Reply mechanics

- **No loading message on Prefix.** The bot sends only the final reply. Slash still calls `deferReply` to meet Discord's 3-second deadline. So the Invocation service has no "error after loading" path for Prefix. This changes [Choose the Discord layer](07-discord-layer.md)'s four reply steps.
- **A Prefix answer is a Discord reply** to the member's message, with the reply ping off.
- **Every bot message uses `allowed_mentions: none`.** A stored `<@id>` shows as a mention and pings nobody, and `@everyone` never fires.
- **All replies are public**, on both Invocations, as in v1.
- **Every reply is an embed**, colour `0xec407a`, except the one case under "Custom Command embed".
- **Every embed text takes one placement rule** (`textPlacement`): the title when it is shorter than 256 characters and has no mention, else the description. A description is a `###` heading on every line that is not blank (Ace, 2026-12-25: a plain description is hard to read). Quotes, Custom Commands, the delete replies and every usage, error, empty-list and maintenance text use it.

### Quote embed

- The author line is the Author's Server name and avatar. The text is `#12: words`. The timestamp is when the Quote was saved.
- The text is the title when it is shorter than 256 characters and has no mention, else the description, as a heading. This fixes B01, where 256 put it in both. A title shows a mention raw (Ace's real-Server check, 2026-12-25).
- **Cap: 4000 characters** of words (a Quote with many lines near the cap shows cut under the `###` heading; accepted, 2026-12-25). Today v1 has no cap: a Slash Quote over 4096 is saved, then Discord rejects the embed, and the member sees "Could not add quote" (a new bug, **B39**). The rejected option was a 240 cap with the title always.
- **`[REDACTED]` exactly as in v1** (Ace): an Author who left shows as `[REDACTED]` with the bot avatar, and a Deleted Quote's text shows as `#12: [REDACTED]`. Each is independent of the other. The bot fetches the member only. Rejected: the user's global name for an Author who left.

### Custom Command embed

- The author line is `Command: !name` with the Server icon. The timestamp is the creation time. The text is the **title** when it is shorter than 256 characters and has no user, role or channel mention, as in v1, else the description (4096 characters), as a heading. A title shows a mention as raw `<@…>` (Ace's real-Server check, 2026-12-25: 1 Custom Command and 6 live Quotes have one). This fixes B32. Ace, 2026-12-25, after the first real-Server checks: the description-only rule lost v1's large bold text, so v2 takes the Quote rule. Of the 161 migrated Custom Commands, 54 are one image link and 26 are one other link; of the other 81, 76 are titles and 5 are descriptions (2026-12-25). A text that an attachment link refresh makes 256 characters or longer moves to the description at send time.
- When the whole text is one URL whose path ends in `.png`, `.jpg`, `.jpeg`, `.gif` or `.webp` (any case, query ignored), it is the embed image. This replaces v1's substring test (B31).
- **The one exception:** a text that is one URL but not a direct image (the 16 tenor pages, the 6 YouTube links) goes out as plain content with no embed. Discord never previews a link inside an embed, so its own preview is the only way to make the GIF or video play.
- **Cap: 4096 characters.** The `###` heading adds 4 characters a line, so a text near the cap shows cut (accepted, 2026-12-25: the longest stored text has 711). A Creator who left shows as `[REDACTED]`, as in v1.
- **Rejected: plain content for every Custom Command** (Claude's recommendation). Ace prefers embeds.

### Texts

Errors have the bot as the author line, as in v1. Each error says what went wrong and shows the correct use.

| Case | Reply |
|---|---|
| No Quotes in the Server | This Server has no Quotes yet. Add one with `!addquote <words> - @author`. |
| Unknown Quote Number | There is no Quote #12. |
| Search without a match | No Quote contains "trash". |
| Add Quote, bad syntax | Use `!addquote <words> - @author`. Example: `!addquote This bot is truly trash - @Ann` |
| Add Quote, too long | A Quote can have at most 4000 characters. This one has 4123. |
| Delete Quote, done | Server name and icon. "Deleted Quote #12." Also when the number becomes free (Ace: no extra note). |
| Delete Quote, already deleted | Quote #12 is already deleted. |
| Delete Quote, bad argument | Use `!dquote <number>`. Example: `!dquote 12` |
| Ratio | Author line: the member. **Quotes**: "Ann has 12 Quotes out of 140." **Share**: "Ann has 8.57% of this Server's Quotes." Two decimals, except a share of zero: "0%" (Ace, 2026-12-25). Correct plurals for 0 and 1 (B10). No Quotes in the Server gives the "no Quotes yet" text (B09). |
| Missing values | Use `!slap <who>, <target>`. |
| Unknown Custom Command (Slash) | There is no Custom Command `!dance` in this Server. |
| Add Custom Command, done | the new embed, placeholders raw, footer "Added `!dance`" |
| Add Custom Command, exists | `!dance` already exists. To change it, delete it with `!dcommand dance` and add it again. (It does not name the Creator: Ace, "no need".) |
| Add Custom Command, bad syntax | Use `!addcommand <name> - <text>`. Example: `!addcommand dance - https://example.com/dance.gif` |
| Add Custom Command, bad name | A name starts with a letter, has at most 32 characters, and has no spaces and no `!`. |
| Add Custom Command, Bot Command name | `!quote` is a TrashBot command. Choose another name. |
| Add Custom Command, too long | A Custom Command can have at most 4096 characters. This one has 4200. |
| Delete Custom Command, done | Server name and icon. "Deleted `!dance`." |
| Delete Custom Command, unknown | There is no Custom Command `!dance` in this Server. |
| Delete Custom Command, no name | Use `!dcommand <name>`. Example: `!dcommand dance` |

### Lists

These complete [How members browse lists](10-list-browsing.md).

- The author line is the Server name and icon. This keeps v1's Server name, taken from the guild cache. The title is `Quotes` or `Custom Commands`. ◀ and ▶ are disabled on the first and the last page.
- Footer: `Page 2 of 14 · 140 Quotes`, which counts live Quotes only.
- Each entry is one embed field (Ace, 2026-12-25, after the first real-Server checks: one-line rows in the description were hard to read). Quote field: name `#12 · Ann`, value `words` then `-# <t:…:d>`. A Deleted Quote: value `[REDACTED]`. An Author who left: `[REDACTED]` in the name.
- Custom Command field: name `!dance · Ann`, value `text` then `-# <t:…:d>`. Both kinds cut the text at 250 characters with `…`.
- Embed dates use Discord's `<t:…:d>`, so each member sees the date in their own locale. v1 used the host's locale.
- Empty: "This Server has no Quotes yet." / "This Server has no Custom Commands yet.", with the add hint and no buttons. This fixes B08.
- Export: `quotes.txt` / `custom-commands.txt`. The first line is `<Server name> — Quotes — exported 2026-12-25`, then a blank line. One entry per paragraph, uncut, with ISO dates.

### Help

Title `TrashBot help`. Footer "Every command also works as /quote, /command and /trash."

Field **Quotes**:

```text
!quote: a random Quote
!quote 12: Quote #12
!quote <words>: a random Quote with these words
!addquote <words> - @author: add a Quote
!dquote 12: delete Quote #12 (also !delquote)
!quotelist: all Quotes
!quoteratio [@member]: a member's share of the Quotes
```

Field **Custom Commands**:

```text
!<name> [values]: run a Custom Command
!addcommand <name> - <text>: add one; ${word} in the text takes a value
!dcommand <name>: delete one (also !delcommand)
!commandlist: all Custom Commands
```

### Slash picker texts

- `/quote` "Quotes of this Server": `random` "Show a random Quote"; `search-by-index` "Show a Quote by its number"; `search-by-text` "Show a random Quote with these words"; `list` "List all Quotes"; `ratio` "Show a member's share of the Quotes" (`author` "Default: you"); `add` "Add a Quote" (`author` "Who said it"); `delete` "Delete a Quote".
- `/command` "Custom Commands of this Server": `get` "Run a Custom Command" (`args` "Values for ${…}, separated by commas"); `list`; `add`; `delete`.
- `/trash` "Show TrashBot help".
- The default status text in config: `!trash for help`.
