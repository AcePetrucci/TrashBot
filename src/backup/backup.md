# backup

The weekly SQL dump to the private backup channel, and the catch-up at start.

- **The channel is the record.** The catch-up reads the backup channel's last message and dumps
  at once when the channel is empty or that message is older than the last Monday 06:00 UTC at
  or before now. The bot keeps no state, so a week in which production was down at the cron time
  still gets its dump. A first rule, "older than 7 days", skipped a start seconds after a missed
  Monday 06:00 and left 14 days between dumps (Ace chose the cron rule, 2026-12-25).
- **`Cron.prev` is strict:** at exactly Monday 06:00 it returns the Monday before. `now + 1`
  makes it return the run at `now`. The weekly schedule and the catch-up share one parsed
  `Cron`, so they cannot drift apart. A start at exactly 06:00 gets its dump from the catch-up:
  `Schedule.cron` is strict too, so the weekly run waits for the next Monday. The catch-up reads
  the clock before the channel, so a slow read near 06:00 cannot make both dump.
- **The cron `0 6 * * 1` in `UTC`** names its zone (Effect uses the host's zone without
  one) and never runs a fire it missed while the process was down; the catch-up covers that.
  `Effect.schedule` waits for the first fire before the first run.
- **A failed dump or catch-up alerts** (`dump:<tag>`, `catch-up:<tag>`) and the bot runs on, for
  defects too (`alertOnFailure` catches the whole cause except an interrupt). Both run forked after
  READY, so neither delays nor stops the start.
- **On a copy, neither runs:** a copy's dump would post data that is not production's.
- The post is the file `trashbot-<timestamp>.sql` with no text, so the channel holds only dumps.
