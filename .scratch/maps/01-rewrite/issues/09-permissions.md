# Who may do what

Type: grilling
Status: resolved 2026-12-25
Blocked by: —

## Question

In v1, any member can delete any Quote or Custom Command, and any member of any Server can change the bot's status in every Server.

Decide who may:

- add a Quote, and delete one (anyone, the Speaker, members with a Discord permission such as Manage Messages, the Server owner)
- add a Custom Command, and delete one (anyone, the Creator, moderators)
- set the bot's status (Ace only?)

Decide also how the bot answers a member who lacks the right.

## Answer

Resolved with Ace, 2026-12-25 (grilling).

**Verdict:** Every member may add and delete Quotes and Custom Commands, as in v1. `!setStatus` goes; the status comes from config.

### Decisions

- **Add a Quote:** any member, in both Invocations.
- **Delete a Quote:** any member. This keeps v1 behaviour on purpose ("anyone for now").
- **Add a Custom Command:** any member.
- **Delete a Custom Command:** any member, also "for now".
- **Bot status:** the rewrite has no `!setStatus` and no Bot Command that sets the status. The status is a config value, set at deploy. Discord presence is one value for the whole bot, so it never differs per Server.
- **Where checks live:** the bot makes every permission check itself, the same way for Prefix and Slash. It registers no `default_member_permissions`. Discord's per-command restriction in Server Settings → Integrations works only per top-level command, and it cannot express "the Speaker may". This rule applies when a later effort adds a restriction.
- **Reply to a member without the right:** none needed, because no Bot Command is restricted.

### Ready for a later effort

A restriction on deletes is out of scope for this effort. When it comes, Ace's definition is ready:

- **Moderator:** a member with the Discord permission Manage Messages in that Server. Administrators and the Server owner have it implicitly. No per-Server config.
- Candidate rules from the sitting: the Speaker or a Moderator deletes a Quote; the Creator or a Moderator deletes a Custom Command. v1 data supports both: Quotes store the Speaker, and Custom Commands store the Creator (`authorID`). The member who saved a Quote is not stored.
- Candidate reply: Slash, an ephemeral reply that names the rule; Prefix, the same text as a normal reply.

`GLOSSARY.md` does not get **Moderator** now: no rule uses it yet. **Bot Owner** was proposed and dropped with `!setStatus`.

### Moved

- What happens when a member adds a Custom Command name that already exists: moved to [Bot Command catalogue](11-bot-command-catalogue.md). It is a question of behaviour and uniqueness, not of permission.
