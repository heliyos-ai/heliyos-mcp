---
name: heliyos-notes
description: Use when reading, writing, changing or deleting notes in Heliyos - meeting notes, call notes, research or anything to remember about a company, person or deal. Covers heliyos_notes_list, heliyos_notes_get, heliyos_notes_create, heliyos_notes_update and heliyos_notes_delete.
---

# Notes

A note is a title and a body, optionally linked to up to 10 records (companies, people, deals) so it shows on them. Notes linked to records can start workers that react to new notes.

## Pick the tool

| You need | Use |
| --- | --- |
| The notes on a record, or notes mentioning something | `heliyos_notes_list` |
| One note's full text | `heliyos_notes_get` |
| To record something learned | `heliyos_notes_create` |
| To fix or extend a note, or change its links | `heliyos_notes_update` |
| To remove a note | `heliyos_notes_delete` |

## Tools

### `heliyos_notes_list`

Read. Notes, newest first, each with id, title, a 200-character preview and its linked records.

- Filter with `record_id` and `search` (titles and bodies). Page with `limit` and `cursor`.
- `"detailed"` returns each note's full text and times; prefer it over many `heliyos_notes_get` calls.

### `heliyos_notes_get`

Read. One note by `note_id` with title, text and linked records. `"concise"` cuts the text at 1500 characters; `"detailed"` returns all of it with created and updated times.

### `heliyos_notes_create`

Write. Required: `title`. Optional: `content` (plain text or simple HTML) and `record_ids` (1 to 10). Every record id is checked first; one unknown id fails the call and nothing is written.

- Calling it twice creates two notes. After a failure, list before retrying.
- Write what was learned and its source (for example the meeting and date). Do not paste whole transcripts or email threads unless the user asks.

### `heliyos_notes_update`

Write. Changes `title`, `content` or `record_ids` of `note_id`; what you leave out is kept.

- `content` replaces the whole body: to add to a note, read it with `heliyos_notes_get` `"detailed"` first and send the full new text.
- `record_ids` **replaces** the links: pass every record the note should stay linked to.

### `heliyos_notes_delete`

Destructive. Permanently deletes one note by `note_id`. Confirm with the user first.

## Care

- Confirm before `heliyos_notes_delete`; it cannot be undone.
- `heliyos_notes_update` with `content` or `record_ids` overwrites; read before you write.
