# Discord attachment links in Custom Commands

Type: task (AFK)
Status: open
Blocked by: —

## Question

29 live Custom Commands store a Discord attachment URL (`cdn.discordapp.com` or `media.discordapp.net`), and 3 of them carry signed `ex=` parameters ([Atlas snapshot and data profile](04-atlas-snapshot.md)). Discord signs attachment links now, so unsigned links can stop working too. 5 more texts point at Discord's media proxy (`images-ext-*.discordapp.net`).

Find, from the snapshot and with read-only requests (no message posted, no gateway login):

- how many of these links return the file today, and how many have expired or fail, per Server
- whether an expired attachment link still shows as an embed image, that is, whether Discord refreshes it when a bot sends it
- whether the original messages still exist, so that a fresh link can be had, or whether the file is gone for good

Record counts and Server IDs only, never the URLs: `.scratch/maps/` is public. This feeds [Migration and cutover](13-migration-and-cutover.md).

## Answer
