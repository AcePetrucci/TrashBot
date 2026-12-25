# How members browse lists

Type: prototype
Status: open
Blocked by: —

## Question

How does a member see all Quotes, or all Custom Commands, of a Server? v1 writes a `.txt` file and serves it from the bot's own HTTP server. The map rules out a hosted file.

Options to make concrete and compare:

- A paginated embed with ◀ ▶ buttons, about 10 entries a page.
- A file attachment sent in the channel, hosted by Discord.
- Pagination, plus an "Export" button that sends the attachment.

Decide also: is the list public in the channel or ephemeral (Slash only), and how long do the buttons stay live.

## Answer
