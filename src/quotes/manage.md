# manage

Adding and deleting Quotes. The deletion rule is in
[docs/adr/0003-quote-deletion.md](../../docs/adr/0003-quote-deletion.md).

- **`!addquote` fetches the Author before it saves,** so a failed member fetch saves nothing,
  and a retry cannot make a second copy.
- **An empty Slash `text` (only spaces) gets the usage text,** as an empty Prefix text does.
