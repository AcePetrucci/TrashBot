# prefix

The Prefix parser turns a message's content into a `BotCommand`, or `null` when the message is
not a Bot Command (normal chat, or a `!word` that the Custom Command lookup handles later).

- **The parsers sit in a `Map`, not a plain object:** the name is member input, and a plain
  object would resolve `!constructor` or `!__proto__` through its prototype.
- **Bad syntax is a `Usage` command, not `null`:** the member called a Bot Command and gets its
  usage text, while an unknown `!word` gets no reply.
- **A Quote Number is at most 15 digits.** A longer digit string is a search; no Server has that
  many Quotes.
