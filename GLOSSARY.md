# TrashBot

A Discord bot for a few friends' servers. It keeps each server's quotes and the custom commands its members make.

## Language

**Server**:
A Discord community the bot is a member of. Every Quote and Custom Command belongs to exactly one Server.
_Avoid_: Guild (outside the code that talks to Discord)

**Creator**:
The member who made a Quote or a Custom Command. The bot does not record the Creator of a Quote.
_Avoid_: Author, owner

### Quotes

**Quote**:
Words a member said, saved in a Server so anyone there can recall them later.
_Avoid_: Message

**Author**:
The person who said the words of a Quote. The Author and the Creator of a Quote can be different people.
_Avoid_: Speaker, sender

**Quote Number**:
The per-Server number of a Quote, shown as `#12`, by which members recall it.
_Avoid_: Index, indexNum, id

**Deleted Quote**:
A Quote a member deleted. It keeps its Quote Number, and members never see its words again. A delete of the Quote with the highest number removes it completely instead, so the next Quote gets that number.
_Avoid_: Redacted Quote

### Commands

**Custom Command**:
A `!name` that a member made in a Server, which replies with the stored text or image. A name is unique in its Server and ignores case: `!Dance` and `!dance` are the same Custom Command. A deleted Custom Command is gone, and its name is free.
_Avoid_: Command, custom

**Bot Command**:
A built-in feature of the bot, such as adding a Quote or showing help.
_Avoid_: Command

**Invocation**:
The way a member calls a Bot Command: **Prefix** (`!quote`) or **Slash** (`/quote random`).
_Avoid_: Legacy command, slash command (as a kind of command)
