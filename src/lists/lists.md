# lists

`!quotelist`, `!commandlist` and their Slash forms post one public embed of 10 entries with ◀ ▶
and Export .txt. Each entry is one field (`entries.ts`): the name `#12 · Ann` or `!dance · Ann`,
bold in Discord, over the text and a `-#` subtext date. Fields give the space between entries
that one-line rows in a description did not (Ace, 2026-12-25). Any member turns the pages; a
click edits the list message in place (`UPDATE_MESSAGE`).

- **Stateless buttons:** the `custom_id` is `list:<quotes|commands>:<prev|next|export>:<page>`,
  and the page is the page the button leads to. A click reads the data again, so a click on a
  message from before a restart works. The action segment keeps the three ids unique on one
  message; `prev` and `next` clamp to the first and last page. The scheme lives in
  `src/invocation/buttons.ts`, because the Invocation service owns the clicks.
- **A click must answer within 3 seconds, with no defer:** the counts, the requested page with its
  member fetches, and the Server lookup run in parallel; only a page past the end reads again.
- **A page past the end shows the last page:** Quotes can be deleted between clicks.
- **The footer counts live entries; the pages count every row,** because a Deleted Quote is a
  `[REDACTED]` entry.
- **Member fetches cover the shown page only,** in parallel; the Invocation's memo fetches each
  member once. Export fetches each distinct member once, 5 at a time.
- **An unexpected error on a click** answers with a new public message with the ref
  (`Transport.unexpected`), so the list message stays as it was.
- **Export** answers with an ephemeral message that carries the `.txt` file, uncut, with ISO
  dates; newlines stay in the file and become spaces in the fields. An Export of a list that has
  become empty answers ephemeral too (`Message.ephemeral`), so the shared list stays as it was.
