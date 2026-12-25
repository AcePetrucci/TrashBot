# v1 behaviour inventory

Type: task (AFK)
Status: resolved 2026-12-25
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

Read from TrashBot `master` (`src/`, TypeScript) and TrashBotAPI `master` (`../TrashBotAPI/src/`, last commit `ac3b76d`, 2022-06-24). Bot paths start at `src/`. API paths start at `../TrashBotAPI/src/`. The `src/**/*.js` files are local build output: git ignores them (`.gitignore:109`), and Heroku compiles the TypeScript on start (`Procfile:1`). So the `.ts` files are the source of truth.

Each bug has the label **Bug:** and an ID (`B01`…). Later tickets can refer to the ID.

`nh` is out of scope. It shares these paths with the other Bot Commands: the Prefix dispatch (`!nh` key), the Slash dispatch and registration (`/nh`), the help embed builder, and the `ready`/`guildCreate` server-config and timer code. Nothing else.

### Bot Commands found

| # | Bot Command | Prefix | Slash |
|---|---|---|---|
| 1 | Random Quote | `!quote` | `/quote random` |
| 2 | Quote by Quote Number | `!quote <number>` | `/quote search-by-index quote-index:<int>` |
| 3 | Quote by text | `!quote <text>` | `/quote search-by-text quote-text:<string>` |
| 4 | Quote list | `!quotelist` | `/quote list` |
| 5 | Quote ratio | `!quoteratio @member` | `/quote ratio quote-author:<user>` |
| 6 | Add Quote | `!addquote <text> - @member` | `/quote add quote-text:<string> quote-author:<user>` |
| 7 | Delete Quote | `!dquote <number>` | `/quote delete quote-index:<int>` |
| 8 | Quote help | `!quote -h`, `!addquote -h`, `!dquote -h` | none |
| 9 | Run a Custom Command | `!<name> [params]` (fallback) | `/command get name:<string> [params:<string>]` |
| 10 | Add Custom Command | `!addcommand <name> - <text>` | `/command add name:<string> text:<string>` |
| 11 | Delete Custom Command | `!dcommand <name>` | `/command delete name:<string>` |
| 12 | Custom Command list | `!commandlist` | `/command list` |
| 13 | Custom Command help | `!command -h` | none |
| 14 | Set status | `!setStatus [text]` | none |

There is no `!trash` Bot Command and no general help, although the bot status advertises `!trash or !trash -h` (see B35).

Who can run each one: anyone who can post in a channel the bot reads, in every Server. No Bot Command checks a role or a permission. The only gate is dev mode: when `DEV` is `true`, only the user whose ID is in `ME` gets a real reply (`bot/events/messageCreate/messageCreate.ts:27`, `bot/events/interactionCreate/interactionCreate.ts:21`). Everyone else gets one picture embed.

### Shared mechanics

#### Prefix dispatch

`bot/events/messageCreate/messageCreate.ts:20-44`:

1. The bot ignores the message when the author is a bot, when the content does not start with `!`, or when the second character is not an ASCII letter `[a-zA-Z]` (`shared/utils/isLetter/isLetter.ts:2-4`). So `!1up`, `! hi` and `!é` are ignored.
2. The bot takes the first space-separated token (`content.split(' ')[0]`) and looks it up in a map of Bot Command names (`messageCreate.ts:35`). The lookup is exact and case-sensitive.
3. When no name matches, the bot uses the `!` entry: the Custom Command handler (`messageCreate.ts:37-39`).

The map keys come from the `data` arrays of the `*.legacy.ts` files:

- `!quote`, `!quoteratio`, `!quotelist`, `!addquote`, `!dquote` (`bot/commands/quotes/quotes.legacy.ts:14-20`)
- `!addcommand`, `!dcommand`, `!commandlist`, `!command`, `!` (`bot/commands/command/command.legacy.ts:14-20`)
- `!setStatus` (`bot/commands/admin/admin.legacy.ts:14-16`)
- `!nh` (out of scope)

Each key only selects a handler file. Inside that file a `switch (true)` on `startsWith` picks the action. So `!Quote` and `!QUOTE` go to the Custom Command fallback. A newline right after the name (`!quote\nhi`) also goes to the fallback, because the first token is then `!quote\nhi`.

#### Slash dispatch

`bot/events/interactionCreate/interactionCreate.ts:18-36`. The bot handles only command interactions (`isCommand()`). It looks up the top-level name (`quote`, `command`, `nh`). Each handler reads `interaction.options.data[0]` as the subcommand. An unknown subcommand returns `Promise.resolve()` with no reply (`bot/commands/quotes/handlers/slash.ts:64-65`, `bot/commands/command/handlers/slash.ts:49-50`). Discord defines every subcommand, so this branch is not reachable in practice.

#### Reply flow

`bot/handlers/interaction/interaction.ts`. The handler tells Prefix and Slash apart by `interaction.options` (only a Slash interaction has it).

- **Loading step** (`deferEmbed`, `interaction.ts:43-54`). Prefix: the bot sends a new channel message with a loading embed, for example "Retrieving quote...". Slash: the bot calls `deferReply()`. Discord then shows "TrashBot is thinking…".
- **Final step** (`editReplyEmbed`, `interaction.ts:67-71`). Prefix: the bot edits its loading message. Slash: the bot edits the deferred reply.
- **Error before the loading step** (`errorReply`, `interaction.ts:95-100`). Prefix: a new channel message. Slash: `interaction.reply`.
- **Error after the loading step** (`errorEditReply`, `interaction.ts:102-107`). The bot edits the loading message or the deferred reply.
- Prefix replies are plain channel messages. They are not Discord replies, so they do not link to the message that started them.
- Slash replies and errors are public. None are ephemeral.

#### Embed styles

All embeds use colour `0xec407a` (pink).

- **Plain embed** (`shared/utils/embed/embed.ts:48-61`). Author name and icon, a timestamp, and the text. When the text is shorter than 256 characters it is the title. When it is longer than 256 it is the description.
- **Loading and error embeds** use the plain embed with author = bot username, icon = bot avatar, timestamp = now (`embed.ts:10-25`, called without an interaction).
- **Quote embed** (`bot/handlers/quote/quote.ts:41-56`). Plain embed. Author = the Speaker's Server display name and avatar. Text = `#<Quote Number>: <words>`, or `#<Quote Number>: [REDACTED]` when the Quote is soft-deleted. Timestamp = when the Quote was saved (`createdAt`), not when it was said. When the Speaker is no longer a member, the author is `[REDACTED]` with the bot avatar (`quote.ts:69-77`).
- **Custom Command embed** (`bot/handlers/custom/custom.ts:143-161`). Author = `Command: !<name>` with the Server icon. Title = the text. Image = the text when it is media. Timestamp = when the Custom Command was made.
- **Help embed** (`shared/utils/embed/embed.ts:27-41`, `68-80`). Author = bot username and avatar. Title = `TrashBot <type> Legacy Help`. Field 1 = a "use Slash instead" notice. Field 2 = the help text. No timestamp.
- **Ratio embed** (`shared/utils/ratio/ratio.ts:15-42`). Author = the member's display name and avatar. Empty title. Two fields. No timestamp.

**Bug:** (B01) When the text is exactly 256 characters, the plain embed puts it in the title and in the description (`embed.ts:58-59`).

#### Errors

Every pipeline ends in `catchError(err => of(err))` (`messageCreate.ts:41-43`, `interactionCreate.ts:33-35`), and every Bot Command catches with one fixed error text. The bot logs nothing.

**Bug:** (B02) The bot swallows every error and logs nothing. A Discord API rejection, a GraphQL syntax error and "not found" all show the same text, or show nothing.

#### How the bot calls TrashBotAPI

Every call is an `axios.post` to `QUOTE_API` with a GraphQL document built by string interpolation, for example `quote: "${quoteText}"` (`bot/commands/quotes/events/addQuote/addQuote.ts:79-90`). The response is read as `data.data.<field>`. When the API returns `null` for a non-null field (`QuoteType!`, `CommandType!` in `../TrashBotAPI/schema.gql:46,48,59,64`), GraphQL sets `data` to `null`. The destructuring then throws, and the Bot Command shows its error text. This is how "not found" works today.

**Bug:** (B03) User text goes into the GraphQL document without escaping. A `"` or a newline in the text breaks the query, so Quotes and Custom Commands with a double quote or with more than one line cannot be added, and a search for them fails. A `\n` typed by the user becomes a real newline. Worse, a crafted text can close the string and add more root fields to the same mutation, for example `deleteAllQuotes` with no `guildID`, which deletes every Quote of every Server (`../TrashBotAPI/src/quotes/quotes.service.ts:90-94`). Any member can do this through `!addquote` or `/quote add`.

### 1. Random Quote

**Trigger.** Prefix: the content is exactly `!quote` (`bot/commands/quotes/handlers/legacy.ts:49`). Slash: `/quote random` (`bot/commands/quotes/quotes.slash.ts:28-35`).

**TrashBotAPI.** Query `findAllQuotes(guildID)` asking for `authorID, quote, indexNum, createdAt` (`bot/commands/quotes/events/getQuotes/random.ts:58-71`). Service `QuotesService.findAllQuotes` returns all Quotes of the Server, soft-deleted ones too, sorted by Quote Number (`../TrashBotAPI/src/quotes/quotes.service.ts:54-58`). The bot picks one with `Math.random()` (`random.ts:69`).

**Reply.** Loading: "Retrieving quote...". Success: the Quote embed. Error: "Could not find any quotes for this server" (`random.ts:49`). A Server with no Quotes gets this error, because `quotes[0]` is `undefined`.

**Edge cases.**

- **Bug:** (B04) The query does not ask for `deleted` (`random.ts:61-66`), and the API returns soft-deleted Quotes. So the random pick can show the full words of a soft-deleted Quote. The words stay in the database after a soft delete.
- **Bug:** (B05) `!quote` followed by a space (or two spaces before the argument) is not equal to `!quote`. The handler then computes `+'' = 0`, so it asks for Quote Number 0 and replies "It seems there is no quote with this index." (`legacy.ts:46`, `byIndex.ts:49`). Discord clients trim trailing spaces, so this is rare.

### 2. Quote by Quote Number

**Trigger.** Prefix: `!quote <rest>` when `+<rest>` is a number, that is not `NaN` (`legacy.ts:46`, `73-77`). The Quote Number is then `+content.split(' ')[1]` (`bot/commands/quotes/events/getQuotes/byIndex.ts:47-49`). Examples: `!quote 12` → Quote Number 12. `!quote 12abc` and `!quote 1 2` → `NaN`, so they go to "Quote by text". `!quote 0x1F` → 31. Slash: `/quote search-by-index quote-index:12`. Discord accepts only integers here (`quotes.slash.ts:37-49`).

**TrashBotAPI.** Query `findQuoteByIndexNum(indexNum, guildID)` asking for `authorID, quote, indexNum, createdAt, deleted` (`byIndex.ts:64-81`). Service `QuotesService.findQuoteByIndexNum` = `findOne({ indexNum, guildID })`, soft-deleted Quotes included (`quotes.service.ts:47-52`). The argument type is `Float` (`schema.gql:45`).

**Reply.** Loading: "Retrieving quote...". Success: the Quote embed. A soft-deleted Quote shows `#12: [REDACTED]` with the Speaker as author. Error: "It seems there is no quote with this index." (`byIndex.ts:55`).

**Edge cases.** An unknown number, 0, a negative number, a fraction (Prefix `!quote 1.5`) and a hard-deleted Quote all give the error. `!quote Infinity` gives the error too, because `Infinity` is not a valid GraphQL literal.

### 3. Quote by text

**Trigger.** Prefix: `!quote <text>` when `+<text>` is `NaN` (`legacy.ts:73-74`). The search text is everything after the first space (`bot/commands/quotes/events/getQuotes/byText.ts:48-50`). Example: `!quote trash`. Slash: `/quote search-by-text quote-text:trash` (`quotes.slash.ts:51-63`).

**TrashBotAPI.** Query `findQuotes(quoteText, guildID)` (`byText.ts:65-82`). Service `QuotesService.findQuotes` = `find({ quote: { $regex: new RegExp(quoteText), $options: 'i' }, guildID })` (`quotes.service.ts:40-45`). The match is case-insensitive, by substring, and soft-deleted Quotes are included. The bot picks one match at random (`byText.ts:80`).

**Reply.** Loading: "Retrieving quote...". Success: the Quote embed. Error: "Could not find any quotes with the given quote text piece" (`byText.ts:56`). No match gives this error.

**Edge cases.**

- **Bug:** (B06) The search text is a regular expression. `!quote (` or `!quote ?` is an invalid pattern and gives the error. `!quote .` matches every Quote.
- **Bug:** (B07) The search runs over the hidden words of soft-deleted Quotes. A match then shows `#N: [REDACTED]`, which tells members that the deleted Quote had that word.

### 4. Quote list

**Trigger.** Prefix: content starts with `!quotelist` (`legacy.ts:55-56`). `!quotelist anything` works too. Slash: `/quote list` (`quotes.slash.ts:65-72`).

**TrashBotAPI.** Query `findAllQuotes(guildID)` with `deleted` (`bot/commands/quotes/events/getQuotes/list.ts:63-77`). Same service as Random Quote: all Quotes, soft-deleted ones too, sorted by Quote Number.

**Reply.** Loading: "Generating the list of quotes from this server...". The bot writes a `.txt` file and replies with its URL. See "The `.txt` lists". Success embed: title `Quotes List: <url>`, author = Server name and icon, timestamp = now (`bot/handlers/list/list.ts:57-68`). Error: "Could not generate the list of quotes" (`list.ts:54`).

**Edge cases.**

- **Bug:** (B08) A Server with no Quotes never gets a final reply. `zip([])` completes without a value (`bot/handlers/list/list.ts:79-81`; RxJS 7.5.5 returns `EMPTY`), so the loading message stays.
- Soft-deleted Quotes appear as `#N: [REDACTED]` lines.

### 5. Quote ratio

**Trigger.** Prefix: content starts with `!quoteratio` (`legacy.ts:58-59`). The member is the first entry of `message.mentions.members` (`bot/commands/quotes/events/getQuotes/ratio.ts:53-55`). Example: `!quoteratio @bob`. Slash: `/quote ratio quote-author:@bob`. The option is required. The bot uses the option's `member` (`ratio.ts:54`).

**TrashBotAPI.** Query `findAllQuotes(guildID)` with `deleted` (`ratio.ts:73-87`). The bot counts the Quotes whose `authorID` (Speaker) equals the member ID (`ratio.ts:94-104`).

**Reply.** Loading: "Retrieving quote ratio...". Success: the ratio embed with two fields (`ratio.ts:111-127`):

- `Quotes Count`: `<name> has <n> <quote|quotes> out of <total>`
- `Quotes Ratio`: `<name> totalizes <pct>% of this server's quotes` (`pct` has two decimals)

Error: "Could not find any quotes for the mentioned user (or lack of)" (`ratio.ts:64`).

**Edge cases.**

- A missing mention (Prefix) gives the error, because `author.id` throws.
- Slash with a user who is not a member: `member` is missing, so the bot gives the error.
- With several mentions, the bot uses the first entry of the mentions collection. Discord does not promise that this is the first mention in the text.
- **Bug:** (B09) A Server with no Quotes divides by zero: `0 * 100 / 0` is `NaN`, so the reply says `has 0 quote out of 0` and `totalizes NaN%` (`ratio.ts:113`).
- **Bug:** (B10) The word is singular unless the count is greater than 1 (`ratio.ts:112`). So 0 gives "0 quote".
- **Bug:** (B11) Both counts include soft-deleted Quotes.

### 6. Add Quote

**Trigger.** Prefix: content starts with `!addquote` and not with `!addquote -h` (`legacy.ts:61-65`). Slash: `/quote add quote-text:<string> quote-author:<user>`, both required (`quotes.slash.ts:93-110`).

**Argument parsing, Prefix** (`bot/commands/quotes/events/addQuote/addQuote.ts:48-54`):

- Words = `content.split(' ').slice(1, -2).join(' ')`. The bot always drops the first token and the **last two** tokens.
- Speaker = the first entry of `message.mentions.members`, else the member who sent the message.

Examples:

- `!addquote This bot is truly trash - @bob` → words "This bot is truly trash", Speaker bob.
- `!addquote I like trains` → words "I", Speaker = the sender.
- `!addquote hi @bob` → words "" → error.
- `!addquote @bob said hi - @alice` → words "<@bob> said hi" (the raw mention stays in the words). The Speaker is the first entry of the mentions collection, which can be bob or alice.

**Bug:** (B12) The Prefix parser never checks for the `-` or for a mention. It cuts two tokens from every message. A message without `- @member` loses its last two words, and the sender becomes the Speaker without notice.

When the message is a Discord reply with the ping on, Discord usually puts the replied-to user into the mentions. That user can then become the Speaker. This depends on Discord, not on the code.

**TrashBotAPI.** Mutation `createQuote(quote: { authorID, guildID, quote })` asking for `quote, authorID, createdAt, indexNum` (`addQuote.ts:73-94`). Resolver adds `createdAt: new Date()` (`../TrashBotAPI/src/quotes/quotes.resolver.ts:23-28`). Service `QuotesService.create` (`quotes.service.ts:23-28`):

1. It reads all Quotes of the Server, soft-deleted ones too, and takes the highest Quote Number (or 0).
2. It saves the new Quote with that number + 1 and `deleted: false` (the input default).
3. It rejects when `authorID` is the string `'null'`.

**Reply.** Empty words: the error "Could not add quote. Maybe you messed up the command?" as a direct reply, without a loading step (`addQuote.ts:56-58`). Otherwise loading "Adding quote...", then the Quote embed of the new Quote (`#<n>: <words>`, author = Speaker). Error after loading: the same text (`addQuote.ts:64`).

**Edge cases.**

- Text with `"` or several lines fails (B03).
- **Bug:** (B13) Two adds at the same time can get the same Quote Number. The service reads the highest number, then saves, with no transaction and no unique index (`quotes.service.ts:24-26`, `../TrashBotAPI/src/quotes/schemas/quote.schema.ts:3-10`).
- After a hard delete of the last Quote, the next add reuses that Quote Number (see "Deletion").
- The Speaker can be any user on Slash, also a bot or a user from outside the Server.

### 7. Delete Quote

**Trigger.** Prefix: content starts with `!dquote` and not with `!dquote -h` (`legacy.ts:67-71`). Quote Number = `+content.split(' ').slice(1)[0]` (`bot/commands/quotes/events/deleteQuote/deleteQuote.ts:43-45`). Example: `!dquote 12`. Slash: `/quote delete quote-index:12` (`quotes.slash.ts:117-129`).

**TrashBotAPI.** Mutation `deleteByIndexNumQuote(guildID, indexNum)` asking for `indexNum` (`deleteQuote.ts:61-77`). Service `QuotesService.deleteByIndexNum` (`quotes.service.ts:76-84`). See "Deletion" for the hard and soft rule.

**Reply.** Loading: "Deleting quote...". Success: plain embed, title `Quote #<n> has been deleted`, author = Server name and icon, timestamp = now (`deleteQuote.ts:49-50`). Error: "Could not delete quote. Maybe you messed up the command?" (`deleteQuote.ts:52`).

**Edge cases.**

- `!dquote` with no number or with text: `NaN` in the GraphQL document, which is a syntax error, so the bot gives the error.
- `!dquote  12` (two spaces): the number is `+'' = 0`, so the bot gives the error.
- An unknown number gives the error (the service returns `null`).
- **Bug:** (B14) Deleting a Quote that is already soft-deleted succeeds again and replies "Quote #N has been deleted".
- Anyone can delete any Quote, also Quotes they did not save.

### 8. Quote help (Prefix only)

**Trigger.** Content starts with `!quote -h` (`legacy.ts:52`), `!addquote -h` (`legacy.ts:61`) or `!dquote -h` (`legacy.ts:67`). Because of `startsWith`, `!quote -hello` also shows help. `!quotelist -h` shows the list, and `!quoteratio -h` runs the ratio (no mention, so an error). Slash has no help.

**TrashBotAPI.** None.

**Reply.** A help embed sent as a new message, with no loading step (`bot/handlers/help/help.ts:29-37`). Titles: `TrashBot Quote Legacy Help`, `TrashBot Add Quote Legacy Help`, `TrashBot Delete Quote Legacy Help`. The texts are in "Every user-facing text".

**Bug:** (B15) The Quote help shows the ratio example as `!quote @User` instead of `!quoteratio @User`, and it spells "comparsion" (`bot/commands/quotes/events/getQuotes/help.ts:26-28`). It also says the list comes "as a .txt file", but the bot sends a link.

### 9. Run a Custom Command

See "Custom Command execution" below.

### 10. Add Custom Command

**Trigger.** Prefix: the content starts with `!addcommand` (`bot/commands/command/handlers/legacy.ts:40-41`). Slash: `/command add name:<string> text:<string>`, both required (`bot/commands/command/command.slash.ts:60-77`).

**Argument parsing, Prefix** (`bot/commands/command/events/addCommand/addCommand.ts:50-56`):

- Name = `content.split(' ')[1]`, the second space-separated token.
- Text = `content.split(' - ')[1]`, the part between the first ` - ` and the second ` - `.
- Creator = `interaction.member.id`, the sender (`addCommand.ts:48`).

Examples:

- `!addcommand dance - https://example.com/dance.gif` → name `dance`, text the URL.
- `!addcommand dance` → text `undefined`, which becomes the string `"undefined"` in the query.
- `!addcommand dance - a - b` → text `a`.
- `!addcommand  dance - x` (two spaces) → name `""` → error.

**TrashBotAPI.** Mutation `createCommand(command: { authorID, guildID, commandName, commandText })` asking for `commandName, commandText, createdAt` (`addCommand.ts:75-97`). Resolver adds `createdAt` (`../TrashBotAPI/src/commands/commands.resolver.ts:23-28`). Service `CommandsService.create` saves a new document with `deleted: false`. It does not check for an existing name (`../TrashBotAPI/src/commands/commands.service.ts:23-26`).

**Reply.** No name: the error "Could not add the custom command. Maybe you messed up?" as a direct reply (`addCommand.ts:58-60`). Otherwise loading "Adding command...", then the Custom Command embed of the new Custom Command. Placeholders stay raw, because the reply has no `authorID` (see "Parameters"). Error after loading: the same text (`addCommand.ts:66`).

**Edge cases.**

- **Bug:** (B16) `!addcommand <name>` without ` - ` saves the text `"undefined"`.
- **Bug:** (B17) `!addcommand <name> - a - b` saves only `a`.
- **Bug:** (B18) There is no `!addcommand -h`. That message saves a Custom Command named `-h` with the text `"undefined"`.
- **Bug:** (B19) The same name can be added again. Lookups return the oldest document (`findOne` with no sort, `commands.service.ts:33-39`), so the new one stays hidden until the old one is deleted.
- **Bug:** (B20) `!addcommand x - ` (nothing after the dash) saves an empty text. Running it later shows "Command !x has been deleted.", because empty text counts as deleted (`bot/handlers/custom/custom.ts:88-102`).
- A name that equals a Bot Command name (`quote`, `addquote`, …) is saved, but `!quote` always runs the Bot Command. Only `/command get name:quote` reaches it.
- A name that does not start with an ASCII letter (`1up`), or a Slash name with a space (`my cmd`), is saved but cannot run by Prefix.
- Text with `"` or several lines fails (B03).
- Slash in a DM: `interaction.member` is `null`, so the code throws before the loading step and Discord shows "The application did not respond".

### 11. Delete Custom Command

**Trigger.** Prefix: the content starts with `!dcommand` (`bot/commands/command/handlers/legacy.ts:43-44`). Name = `content.split(' ')[1]` (`bot/commands/command/events/deleteCommand/deleteCommand.ts:48-50`). Example: `!dcommand dance`. Slash: `/command delete name:dance` (`command.slash.ts:84-96`).

**TrashBotAPI.** Mutation `deleteByNameCommand(guildID, commandName)` asking for `commandName` (`deleteCommand.ts:69-85`). Service `CommandsService.deleteByName` = `findOneAndDelete({ commandName, guildID })`, a hard delete (`commands.service.ts:64-68`).

**Reply.** No name: the error "Could not delete the custom command. Maybe you messed up?" as a direct reply (`deleteCommand.ts:52-54`). Otherwise loading "Deleting command...", then the Custom Command embed in its "deleted" form: title `Command !<name> has been deleted.`, author = Server name and icon, timestamp = now (`custom.ts:96-102`). The reply has no `commandText`, so the deleted form applies. Error after loading: the same text (`deleteCommand.ts:60`). An unknown name gives the error.

**Edge cases.**

- **Bug:** (B21) The delete filter does not check `deleted`. When an old soft-deleted document with the same name exists, the bot can hard-delete that hidden document. The visible Custom Command then stays, and the reply still says "has been deleted".
- With duplicates (B19), one delete removes the oldest. The next one then becomes visible.
- Anyone can delete any Custom Command, also ones they did not make.

### 12. Custom Command list

**Trigger.** Prefix: the content is exactly `!commandlist` (`bot/commands/command/handlers/legacy.ts:37-38`). `!commandlist x` instead runs a Custom Command named `commandlist`. Slash: `/command list` (`command.slash.ts:46-53`).

**TrashBotAPI.** Query `findAllCommands(guildID)` asking for `authorID, commandName, commandText, createdAt` (`bot/commands/command/events/getCommand/list.ts:63-76`). Service `CommandsService.findAllCommands` = `find({ deleted: false, guildID })`, with no sort, so the order is the database order (`commands.service.ts:41-46`).

**Reply.** Loading: "Generating the list of custom commands from this server...". Success: title `Commands List: <url>`, author = Server name and icon. Error: "Could not generate the list of custom commands" (`list.ts:54`).

**Edge cases.** A Server with no Custom Commands never gets a final reply (B08). A Creator who left the Server shows as `[REDACTED]` (`custom.ts:122-136`).

### 13. Custom Command help (Prefix only)

**Trigger.** Content starts with `!command -h` (`bot/commands/command/handlers/legacy.ts:46-47`). The key `!command` selects the handler.

**Reply.** Help embed, title `TrashBot Custom Legacy Help` (`bot/commands/command/events/getCommand/help.ts:32-42`). The help lists `!commandlist`, `!command -h`, `!addcommand` and `!dcommand`. It does not explain how to run a Custom Command or how to use parameters.

**Bug:** (B22) The help says `!command -h` "Shows the quote help panel" (`help.ts:21`). It is the Custom Command help.

### 14. Set status (Prefix only)

**Trigger.** First token is exactly `!setStatus` (capital S) (`bot/commands/admin/admin.legacy.ts:14-16`, `bot/commands/admin/handlers/legacy.ts:25`). `!setstatus` goes to the Custom Command fallback. Text = everything after the first space (`bot/commands/admin/events/setStatus.ts:14`).

**Effect.** `client.user.setActivity(text || '!trash or !trash -h')` (`setStatus.ts:16`). Discord shows it as "Playing <text>". It applies to every Server and lasts until the next restart.

**TrashBotAPI.** None. **Reply.** None.

**Bug:** (B23) Anyone in any Server can change the bot's status. The name sounds like an owner command, but nothing checks the sender.

### Custom Command execution

#### The `!` fallback

Any message that passes the Prefix gate and whose first token is not a Bot Command name goes to the Custom Command handler (`messageCreate.ts:37-39`). The handler then checks, in this order (`bot/commands/command/handlers/legacy.ts:36-50`):

1. content is exactly `!commandlist` → list
2. content starts with `!addcommand` → add
3. content starts with `!dcommand` → delete
4. content starts with `!command -h` → help
5. otherwise → run a Custom Command

Name = `content.split('!')[1].split(' ')[0]` (`bot/commands/command/events/getCommand/getCommand.ts:48-51`). So `!dance` → `dance`, and `!dance!x` → `dance`.

**Bug:** (B24) `!command <name>` does not run `<name>`. The name parser takes the text after `!`, which is `command`, so the bot looks for a Custom Command named `command`.

**Bug:** (B25) Steps 2 and 3 use `startsWith` on the fallback path. So `!addcommandfoo dance - x` adds `dance`, and `!dcommands dance` deletes `dance`.

**Bug:** (B26) Every message like `!wow` or `!lol` that is not a Custom Command makes the bot post a loading embed and then "Could not find any commands with the given command name". Normal chat that starts with `!` and a letter produces bot noise.

Slash: `/command get name:<string> [params:<string>]` (`command.slash.ts:28-44`). The name is used as typed.

**TrashBotAPI.** Query `findCommand(commandName, guildID)` asking for `commandName, commandText, createdAt, authorID` (`getCommand.ts:70-86`). Service `CommandsService.findCommand` = `findOne({ deleted: false, commandName, guildID })` (`commands.service.ts:33-39`). The match is exact and case-sensitive (since commit `ac3b76d`, 2022-06-24; before that it was a regex). So `!Dance` does not find `dance`.

**Reply.** Loading: "Retrieving command...". Success: the Custom Command embed. Error: "Could not find any commands with the given command name" (`getCommand.ts:61`). Every failure in this path shows this one text, also failures that have nothing to do with the name (B27, B28, B29, B31, B32).

#### Parameters `${…}`

Parameter parsing runs only when the Custom Command has text and an `authorID` (`bot/handlers/custom/custom.ts:34-36`). Only the "run" path asks for `authorID`, so the add reply shows the raw placeholders.

Arguments:

- Prefix: `content.split(' ').slice(1).join(' ').split(',')` (`getCommand.ts:53-55`). Comma-separated. Example: `!greet Big John, Ann` → `["Big John", " Ann"]`.
- Slash: the `params` option split on spaces, `.split(' ')` (`getCommand.ts:53-54`). Example: `params:Big John` → `["Big", "John"]`.

Placeholders (`custom.ts:48-76`):

1. The bot splits the text on spaces. Every token that starts with `${` is a placeholder. The key is the token with its first comma removed. Duplicates count once. The order is the order of first use.
2. When the text has placeholders and the argument list is empty or missing, the reply text is "This custom command needs additional parameters" (`custom.ts:58-60`).
3. Otherwise the n-th distinct placeholder gets the n-th argument, with its first comma removed and trimmed (`custom.ts:64-66`).
4. Each placeholder token is replaced as a whole. The placeholder's own name has no meaning, only its position. Extra arguments are ignored.

Example: text `Hello ${name} and ${other}`, `!greet Bob, Ann` → `Hello Bob and Ann`.

- **Bug:** (B27) A placeholder followed by a comma (`${a}, ${b}`) always fails. The map key has no comma, but the lookup uses the token with the comma (`custom.ts:70`), so it gets `undefined` and throws.
- **Bug:** (B28) On Prefix, no arguments still gives a list of one empty string (`''.split(',')` is `['']`). So the "needs additional parameters" text never shows on Prefix. One placeholder becomes empty text. Two or more throw.
- **Bug:** (B29) Fewer arguments than placeholders throws on both Invocations (`commandParams.at(i)` is `undefined`, `custom.ts:65`).
- **Bug:** (B30) Prefix splits on commas and Slash splits on spaces. The Slash option hint is `X, Y`. Multi-word arguments are not possible on Slash.
- Characters after the placeholder in the same token are lost: `${name}!` becomes `Bob`. `${name}` and `${name}.` are two different placeholders.

#### Media detection

`custom.ts:23`, `86-95`. The text counts as media when it contains `.webp`, `.png`, `.jpg`, `.jpeg` or `.gif` anywhere. The match is case-sensitive. When the text is media, the embed has an empty title and the whole text as the image URL. Otherwise the text is the title.

- **Bug:** (B31) The check is a substring test, not a URL test. Text like `look at cat.png lol` becomes an invalid image URL, Discord rejects the embed, and the user sees "Could not find any commands with the given command name". `.PNG` and `.mp4` are not media, so they show as plain title text. A link in a title is not clickable and Discord does not preview it.
- **Bug:** (B32) The text goes into the embed title with no length check (`custom.ts:153`). Discord limits titles to 256 characters, so a longer text fails with the same misleading error. The plain embed handles this case (`embed.ts:58-59`), the Custom Command embed does not.

#### Memoize

`custom.ts` and `bot/handlers/quote/quote.ts` wrap their functions in `lodash/fp` `memoize`. The cache key is the first argument only. Each Invocation builds new handler objects (for example `customHandler(interaction, client)` inside each event function, and `quotesCommands()` inside each trigger, `bot/commands/quotes/quotes.legacy.ts:28`). So the cache lives for one Invocation only and has no effect across Invocations. Inside one list, `_fetchMember` caches by user ID, so the bot fetches each Speaker or Creator once. The memoized promises never reject, because `_fetchMember` catches. `formatCustom` changes `command.commandText` in place (`custom.ts:35`); this has no visible effect.

### Deletion

#### Quotes

Code path: `!dquote` / `/quote delete` → `deleteQuote.ts:61-77` → mutation `deleteByIndexNumQuote` (`../TrashBotAPI/src/quotes/quotes.resolver.ts:106-112`) → `QuotesService.deleteByIndexNum` (`quotes.service.ts:76-84`):

1. It reads all Quotes of the Server (soft-deleted ones too), sorted by Quote Number, and takes the highest number.
2. When the requested number is the highest, it calls `findOneAndDelete`. This is a **hard** delete: the document is gone.
3. Otherwise it calls `findOneAndUpdate(filter, { deleted: true })`. This is a **soft** delete: the words, the Speaker and the date stay in the database.

Results:

- A soft-deleted Quote keeps its Quote Number. Find by number, the list and search by text show it as `#N: [REDACTED]`. Random Quote shows its words (B04). Ratio counts it (B11).
- After a hard delete, the next Quote added gets the same number, because creation uses the highest number + 1 (`quotes.service.ts:24`).
- When the highest Quote is soft-deleted, it stays soft until someone deletes it again. The next delete of that number is then hard.
- This rule exists since commit `f77577d` (2022-06-24). From 2022-06-14 to 2022-06-24 every delete by number was hard. Before 2022-06-21, the find queries hid soft-deleted Quotes (`deleted: false`); commit `a83e6aa` removed that filter.

Operations the bot does not use: `deleteQuote(id)` (soft, `quotes.service.ts:72-74`), `trueDeleteQuote(id)` (hard, `86-88`), `deleteAllQuotes(guildID?)` (hard, all Quotes when `guildID` is missing, `90-94`), `findDeletedQuotes`, `createQuoteAtIndex`.

#### Custom Commands

Code path: `!dcommand` / `/command delete` → `deleteCommand.ts:69-85` → mutation `deleteByNameCommand` (`../TrashBotAPI/src/commands/commands.resolver.ts:86-92`) → `CommandsService.deleteByName` = `findOneAndDelete({ commandName, guildID })` (`commands.service.ts:64-68`). Today the bot only **hard**-deletes Custom Commands.

Soft-deleted Custom Commands exist from earlier code. Until commit `f77577d` (2022-06-24), `deleteByName` did `findOneAndUpdate(filter, { deleted: true })` with a regex on the name. So documents with `deleted: true` from before that date are likely in the database. The finds hide them (`deleted: false`, `commands.service.ts:35`, `42`). The delete does not (B21).

Operations the bot does not use: `deleteCommand(id)` (soft, `commands.service.ts:60-62`), `trueDeleteCommand(id)` (hard, `70-72`), `deleteAllCommands(guildID?)` (hard, all Custom Commands when `guildID` is missing, `74-78`), `findDeletedCommmands` (three m's).

### TrashBotAPI surface and data

NestJS 8, Apollo GraphQL, Mongoose 6. Collections (no indexes other than `_id`):

- `Quote`: `guildID`, `authorID` (Speaker), `quote`, `deleted`, `indexNum` (Quote Number), `createdAt` (`../TrashBotAPI/src/quotes/schemas/quote.schema.ts:3-10`).
- `Command`: `guildID`, `authorID` (Creator), `commandName`, `commandText`, `deleted`, `createdAt` (`../TrashBotAPI/src/commands/schemas/command.schema.ts:3-10`).
- `ServerConfig`: `nh` only, `guildID` unique.

Operations the bot uses, outside `nh`:

| GraphQL operation | Service method | Bot Command |
|---|---|---|
| `findAllQuotes` | `QuotesService.findAllQuotes` | Random Quote, Quote list, Quote ratio |
| `findQuoteByIndexNum` | `QuotesService.findQuoteByIndexNum` | Quote by Quote Number |
| `findQuotes` | `QuotesService.findQuotes` | Quote by text |
| `createQuote` | `QuotesService.create` | Add Quote |
| `deleteByIndexNumQuote` | `QuotesService.deleteByIndexNum` | Delete Quote |
| `findCommand` | `CommandsService.findCommand` | Run a Custom Command |
| `findAllCommands` | `CommandsService.findAllCommands` | Custom Command list |
| `createCommand` | `CommandsService.create` | Add Custom Command |
| `deleteByNameCommand` | `CommandsService.deleteByName` | Delete Custom Command |

The services skip the `guildID` filter when `guildID` is empty (`...guildID ? { guildID } : {}`). The bot always sends one, but in a DM it is the string `"null"` (B38).

**Bug:** (B33) The API has no authentication and enables CORS for every origin (`../TrashBotAPI/src/main.ts:10`). Anyone who knows the URL can call every operation, including `deleteAllQuotes` and `deleteAllCommands` with no `guildID`.

### The bot's HTTP server and the `.txt` lists

#### HTTP server

`src/index.ts:25-37`, `47`. A Node `http` server on `PORT` or 4444. It serves the `public/` folder with `serve-static`, as `text/plain; charset=utf-8`. Every other path answers `TrashBot JS` with status 200. It exists because a Heroku web dyno must bind a port, and to serve the lists.

#### The `.txt` lists

`bot/handlers/list/list.ts:41-123`:

1. The bot builds one line per item, in API order: `<text> - <author> - <date>` followed by a blank line (`list.ts:89-98`). The date uses `toLocaleDateString()` of the host.
   - Quote line: `#<n>: <words> - <Speaker name> - <date>`, or `#<n>: [REDACTED] - …` for soft-deleted Quotes (`quote.ts:46-48`).
   - Custom Command line: `!<name>: <text> - <Creator name> - <date>` (`custom.ts:105-115`).
   - A member who left shows as `[REDACTED]`.
2. It writes the file `public/quotes/<serverID>.quotes.txt` or `public/commands/<serverID>.commands.txt`, and overwrites the old one (`list.ts:110`, `115`). The path is relative to the working directory.
3. The first line is `<SERVER NAME IN CAPITALS> QUOTES LIST ` or `… COMMANDS LIST `, then a blank line (`list.ts:116`).
4. It replies with `http://localhost:4444/<path>` in dev mode, else `https://trashbotjs.herokuapp.com/<path>` (`list.ts:111-113`).

Notes:

- The file is public. Anyone who knows a Server ID can read every Quote of that Server.
- Heroku dyno disks are temporary, so a restart deletes the files.
- **Bug:** (B34) The host is hardcoded to `trashbotjs.herokuapp.com`, and the bot replies before the write stream finishes (`list.ts:120-122`). A fast click can get a partial file.

### Events

- **`ready`** (`bot/events/ready/ready.ts:29-44`): sets the activity to `Development Mode` or `!trash or !trash -h`. For every cached Server it reads or creates the `nh` server config and starts the `nh` timer (out of scope). In dev mode it registers the Slash commands. Then it loads the Slash and Prefix maps from the compiled files under `src/bot/commands/` (`shared/utils/commands/readCommandsFiles/readCommandsFiles.ts:11`).
- **`guildCreate`** (`bot/events/guildCreate/guildCreate.ts:30-46`): registers the Slash commands (globally, see below) and runs the `nh` config and timer path (out of scope; it never saves a config, because the blank config object is truthy).
- **`messageCreate`**: Prefix dispatch (see above).
- **`interactionCreate`**: Slash dispatch (see above).
- There is no `guildDelete` handler. When the bot leaves a Server, its Quotes and Custom Commands stay in the database.

**Bug:** (B35) The status advertises `!trash or !trash -h` (`ready.ts:32`, `setStatus.ts:16`), but no Bot Command has that name. `!trash` runs the Custom Command fallback, so it works only if the Server has a Custom Command named `trash`.

### Startup and Slash registration

1. `src/index.ts` loads `module-alias` and `dotenv`, builds the HTTP server and the bot, calls `login(TOKEN)` (`src/core/core.ts:67`), and listens on the port. A failed login only logs `RIP` (`src/index.ts:46`). The process keeps running because of the HTTP server.
2. The client asks for these intents: `DIRECT_MESSAGES`, `GUILDS`, `GUILD_EMOJIS_AND_STICKERS`, `GUILD_MEMBERS`, `GUILD_MESSAGE_TYPING`, `GUILD_MESSAGES`, `GUILD_VOICE_STATES` (`shared/utils/intents/intents.ts:3-11`). There is no `MESSAGE_CONTENT` and no `partials` option.
3. Environment variables read: `TOKEN`, `CLIENT_ID`, `QUOTE_API`, `DEV`, `ME`, `PORT`, and `DOUJIN_URL` (`nh`). The API reads `DB_URI` and `PORT`.
4. Slash registration (`shared/utils/commands/createSlashCommands/createSlashCommands.ts:13-39`): one `PUT` of all three definitions (`quote`, `command`, `nh`) to the **global** application commands. The call is not awaited and has no catch. It runs on every `guildCreate`, and on `ready` only in dev mode.

- **Bug:** (B36) In production the bot registers the Slash commands only when it joins a new Server. A deploy that changes a definition has no effect on Discord until the next join. A failed `PUT` is an unhandled rejection.
- **Bug:** (B37) `DEV` must be set. `JSON.parse(undefined)` throws when the event modules load (`messageCreate.ts:13`, `interactionCreate.ts:11`, `ready.ts:19`), so the bot does not start.
- **Bug:** (B38) The Slash definitions do not call `setDMPermission(false)`, and no handler checks for a Server. In a DM, `guildId` is `null` and the queries send the string `"null"`. So `/quote add` in a DM saves a Quote in a Server named `"null"`. `/quote delete` in a DM deletes in that Server, then fails to reply (`interaction.guild.name` throws). `/command add` throws (`member` is `null`). Prefix in DMs is probably not delivered at all, because discord.js 13 needs the `CHANNEL` partial for DM messages.

### Where Prefix and Slash differ

| Topic | Prefix | Slash |
|---|---|---|
| Help | `!quote -h`, `!addquote -h`, `!dquote -h`, `!command -h` | none |
| Set status | `!setStatus` | none |
| Quote lookup | one name, `!quote`, split by "is it a number" | three subcommands |
| Add Quote Speaker | first mention, else the sender; last two tokens dropped (B12) | required user option |
| Quote ratio member | optional mention; missing → error | required user option |
| Run a Custom Command | `!<name>`; name must start with an ASCII letter and must not be a Bot Command name | `/command get`; any name |
| Parameters | comma-separated; "needs parameters" text never shows (B28) | space-separated (B30) |
| `!command <name>` | looks up `command` (B24) | n/a |
| Loading step | a new channel message with a loading embed, edited later | `deferReply`, edited later |
| Early error | new channel message | `interaction.reply` |
| DMs | probably not received | accepted, saved under `"null"` (B38) |
| Case | `!Quote` falls to the Custom Command fallback | Discord makes names lowercase |

### Every user-facing text

Error texts are embed titles. Loading texts are embed titles. Bot paths start at `src/`.

#### Loading texts

- "Retrieving quote..." — `bot/commands/quotes/events/getQuotes/random.ts:45`, `byIndex.ts:51`, `byText.ts:52`
- "Generating the list of quotes from this server..." — `bot/commands/quotes/events/getQuotes/list.ts:50`
- "Retrieving quote ratio..." — `bot/commands/quotes/events/getQuotes/ratio.ts:57`
- "Adding quote..." — `bot/commands/quotes/events/addQuote/addQuote.ts:60`
- "Deleting quote..." — `bot/commands/quotes/events/deleteQuote/deleteQuote.ts:47`
- "Retrieving command..." — `bot/commands/command/events/getCommand/getCommand.ts:57`
- "Generating the list of custom commands from this server..." — `bot/commands/command/events/getCommand/list.ts:50`
- "Adding command..." — `bot/commands/command/events/addCommand/addCommand.ts:62`
- "Deleting command..." — `bot/commands/command/events/deleteCommand/deleteCommand.ts:56`

#### Error texts

- "Could not find any quotes for this server" — `random.ts:49`
- "It seems there is no quote with this index." — `byIndex.ts:55`
- "Could not find any quotes with the given quote text piece" — `byText.ts:56`
- "Could not generate the list of quotes" — `bot/commands/quotes/events/getQuotes/list.ts:54`
- "Could not find any quotes for the mentioned user (or lack of)" — `ratio.ts:64`
- "Could not add quote. Maybe you messed up the command?" — `addQuote.ts:57`, `64`
- "Could not delete quote. Maybe you messed up the command?" — `deleteQuote.ts:52`
- "Could not find any commands with the given command name" — `getCommand.ts:61`
- "Could not generate the list of custom commands" — `bot/commands/command/events/getCommand/list.ts:54`
- "Could not add the custom command. Maybe you messed up?" — `addCommand.ts:59`, `66`
- "Could not delete the custom command. Maybe you messed up?" — `deleteCommand.ts:53`, `60`

#### Success and content texts

- `#<n>: <words>` and `#<n>: [REDACTED]` — `bot/handlers/quote/quote.ts:46-48`
- `[REDACTED]` as a member name — `quote.ts:75`, `bot/handlers/custom/custom.ts:132`
- `Quote #<n> has been deleted` — `deleteQuote.ts:49`
- `Quotes Count` / `<name> has <n> <quote|quotes> out of <total>` — `ratio.ts:117-118`
- `Quotes Ratio` / `<name> totalizes <pct>% of this server's quotes` — `ratio.ts:121-122`
- `Command: !<name>` (embed author) — `custom.ts:91`
- `Command !<name> has been deleted.` — `custom.ts:97`
- "This custom command needs additional parameters" — `custom.ts:59`
- `<Quotes|Commands> List: <url>` — `bot/handlers/list/list.ts:59`
- List file first line `<SERVER NAME> <QUOTES|COMMANDS> LIST ` — `list.ts:116`
- List file lines `<text> - <author> - <date>` — `list.ts:91-94`
- Custom Command list line text `!<name>: <text>` — `custom.ts:111`

#### Status and other texts

- Activity `Development Mode` — `bot/events/ready/ready.ts:31`
- Activity `!trash or !trash -h` — `ready.ts:32`, `bot/commands/admin/events/setStatus.ts:16`
- Dev-mode picture for everyone except `ME`: an embed with only the image `https://i.pinimg.com/474x/3a/06/4c/3a064c28f605779a453ff39f74eb3b22.jpg` — `bot/events/messageCreate/messageCreate.ts:29`, `bot/events/interactionCreate/interactionCreate.ts:23`
- HTTP fallback body `TrashBot JS` — `src/index.ts:34`

#### Help embeds

Shared frame (`shared/utils/embed/embed.ts:35-38`), where `<type>` is `Quote`, `Add Quote`, `Delete Quote` or `Custom`:

- Title: `TrashBot <type> Legacy Help`
- Field 1 name: `This is the Legacy version of <type> Commands`
- Field 1 value: `It is highly recommended that you use the <type> Slash Commands version instead`

Field 2 values below are verbatim. In the source, each value starts and ends with a newline and each line has six spaces of indentation; the bot sends that whitespace too.

Quote help, field 2 name `Get Quotes Commands` (`bot/commands/quotes/events/getQuotes/help.ts:15-37`):

```text
**!quote**
Shows a random quote from this server.

**!quote -h**
Shows the quote help panel (this one right here).

**!quotelist**
Shows this server's list of quotes as a .txt file.

**!quoteratio <@user>**
Ex: *!quote @User*
Shows the quote ratio of the specified user in comparsion to the server members.

**!quote <quote_index>**
Ex: *!quote 1*
Shows a specific quote based on its index.

**!quote <quote_text>**
Ex: *!quote trash*
Shows a random quote which contains the specified quote text.
```

Add Quote help, field 2 name `Add Quotes Commands` (`bot/commands/quotes/events/addQuote/help.ts:15-20`):

```text
**!addquote <quote_text> - <@user>**
Ex: *!addquote This bot is truly trash - @user*
Adds a quote with the given text and user. The user MUST be after a "-", else it will not format the quote properly.
```

Delete Quote help, field 2 name `Delete Quotes Commands` (`bot/commands/quotes/events/deleteQuote/help.ts:15-21`):

```text
**!dquote <quote_index>**
Ex: *!dquote 1*
Deletes the quote's content if it's not the last quote created on the server.
If it is, the quote is permanently and completely deleted.
```

Custom Command help, field 2 name `Custom Commands` (`bot/commands/command/events/getCommand/help.ts:15-28`):

```text
**!commandlist**
Shows this server's list of commands as a .txt file.

**!command -h**
Shows the quote help panel (this one right here).

**!addcommand <command_name> - <command_text>**
Adds a custom command with the given command name and command text.

**!dcommand <command_name>**
Deletes a custom command with the given command name.
```

#### Slash definitions (shown in the Discord command picker)

`/quote` — "Shows a random quote from this server" (`bot/commands/quotes/quotes.slash.ts:19-20`):

- `random` — "Shows a random quote from this server" (`:30-31`)
- `search-by-index` — "Shows a specific quote from this server based on the index"; option `quote-index` (integer, required) — "1" (`:39-45`)
- `search-by-text` — "Shows a random quote from this server which contains the specified quote text"; option `quote-text` (string, required) — "Trash" (`:53-59`)
- `list` — "Sends a text file showing the list of quotes from this server" (`:67-68`)
- `ratio` — "Shows the ratio of quotes for the mentioned user compared to the server"; option `quote-author` (user, required) — "@User" (`:76-82`)
- `add` — "Adds a quote to this server"; options `quote-text` (string, required) — "This bot is truly trash", `quote-author` (user, required) — "@User" (`:95-106`)
- `delete` — "Deletes a quote from this server"; option `quote-index` (integer, required) — "1" (`:119-125`)

`/command` — "Custom Commands" (`bot/commands/command/command.slash.ts:19-20`):

- `get` — "Shows the desired custom command"; options `name` (string, required) — "dance", `params` (string, optional) — "X, Y" (`:30-40`)
- `list` — "Sends a text file showing the list of commands from this server" (`:48-49`)
- `add` — "Adds the desired custom command"; options `name` (string, required) — "dance", `text` (string, required) — "https://dance.gif" (`:62-73`)
- `delete` — "Deletes the desired custom command"; option `name` (string, required) — "dance" (`:86-92`)

### What the code cannot tell

- **Message content.** The bot does not ask for the `MESSAGE_CONTENT` intent (`intents.ts:3-11`). Whether Prefix Invocation still gets message text today depends on the Developer Portal setting and the gateway version that discord.js 13.8 uses. Cannot be determined from code.
- **The live host.** The list URL points to `trashbotjs.herokuapp.com`. Where v1 and TrashBotAPI run today, and whether the list links work, cannot be determined from code.
- **Mention order.** Which user `mentions.members.first()` returns when a message has several mentions depends on the order Discord sends. The code does not sort it.
- **A `trash` Custom Command.** Whether Servers made a Custom Command named `trash` to back the advertised help (B35) needs the data snapshot.

### Cross-check with the data snapshot

[Atlas snapshot and data profile](04-atlas-snapshot.md) confirms these bugs in the real data:

- B19: 9 names in 4 Servers have more than one live row (22 extra rows).
- B21: 24 soft-deleted Custom Commands exist, all older than 2022-02-18, and 15 of them share a name with a live row in the same Server. So `!dcommand <name>` can hit a hidden row today.
- B32: 10 live Custom Commands have non-media text over 256 characters, so they fail today.
- Every document has a `deleted` field, so the `deleted: false` filter hides nothing by accident.
