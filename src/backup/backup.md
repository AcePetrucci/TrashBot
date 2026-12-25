# backup

The weekly SQL dump to the private backup channel, and the catch-up at start.

- **The channel is the record.** The catch-up reads the backup channel's last message and dumps
  at once when the channel is empty or that message is older than 7 days. The bot keeps no
  state, so a week in which production was down at the cron time still gets its dump.
- **`Schedule.cron("0 6 * * 1", "UTC")`** names its zone (Effect uses the host's zone without
  one) and never runs a fire it missed while the process was down; the catch-up covers that.
  `Effect.schedule` waits for the first fire before the first run.
- **A failed dump or catch-up alerts** (`dump:<tag>`, `catch-up:<tag>`) and the bot runs on, for
  defects too (`alertOnFailure` catches the whole cause except an interrupt). Both run forked after
  READY, so neither delays nor stops the start.
- **On a copy, neither runs:** a copy's dump would post data that is not production's.
- The post is the file `trashbot-<timestamp>.sql` with no text, so the channel holds only dumps.
