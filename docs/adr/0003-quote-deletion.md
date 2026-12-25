# Quote deletion keeps the number, except for the newest Quote

A delete of a Quote sets `deleted_at`, and the Quote keeps its Quote Number for ever, so `#12` never points at other words. The exception is the Quote with the highest number of its Server: when it is live, a delete removes the row, and the next Quote gets that number again. Members add a Quote with a typo and delete it at once. Without the exception, every typo would leave a permanent gap.

## Considered options

- **Numbers are never reused:** each typo leaves a gap for ever.
- **One soft-delete rule for Quotes and Custom Commands,** so that every delete can be undone: a Custom Command has no number to keep, and its old soft-deleted rows caused v1's duplicate names. Custom Commands are hard-deleted.

## Consequences

- The next Quote Number is the maximum over all rows of the Server, Deleted Quotes included, so a soft-deleted number is never reused.
- The choice between remove and soft delete is one statement or one transaction. Otherwise an add between the read and the delete leaves a permanent hole.
- The removal of the newest Quote cannot be undone. That is accepted, because its purpose is to fix a typo that the member adds again at once.
