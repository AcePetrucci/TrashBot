# Data model

Type: grilling
Status: open
Blocked by: [Atlas snapshot and data profile](04-atlas-snapshot.md), [Choose hosting and database](06-hosting-and-database.md)

## Question

What are the tables (or collections) for Quotes and Custom Commands in the chosen database?

Decide:

- How a Quote Number is allocated without a race, and whether numbers are ever reused.
- What deleting a Quote means. v1 hard-deletes the last number and soft-deletes the rest, which shows `#12: [REDACTED]`.
- What deleting a Custom Command means, and whether a deleted name can be made again.
- Uniqueness rules: a Custom Command name per Server, a Quote Number per Server.
- How the migration maps each v1 field, including the anomalies the snapshot finds.

## Answer
