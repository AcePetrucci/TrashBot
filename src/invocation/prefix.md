# prefix

The Prefix parser turns a message's content into a `BotCommand`, or `null` when the message does
not pass the gate (`!` and a letter). A `!word` that names no Bot Command becomes a `CommandRun`
with `silentIfMissing`: the runner asks the Custom Commands whether it exists before anything
else, so normal chat that starts with `!` gets no reply and no log line.

- **Every parser name is a reserved Custom Command name** (`BOT_COMMAND_NAMES`); a test ties
  the two, so a new alias cannot become a Custom Command that never runs.
- **The parsers sit in a `Map`, not a plain object:** the name is member input, and a plain
  object would resolve `!constructor` or `!__proto__` through its prototype.
- **Bad syntax is a `Usage` command, not `null`:** the member called a Bot Command and gets its
  usage text, while an unknown `!word` gets no reply.
- **A Quote Number is at most 15 digits.** A longer digit string is a search; no Server has that
  many Quotes.
- **`-h` is checked after the Bot Command name and before its parser,** as the exact first token
  of the rest, with case: `!quote -h` and `!addquote -h - @Ann` show the help, `!quote -hello`
  and `!quote -H` are searches, and a Custom Command (`!dance -h`) gets `-h` as its value.
