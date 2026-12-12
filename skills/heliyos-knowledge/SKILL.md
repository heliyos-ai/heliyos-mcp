---
name: heliyos-knowledge
description: Use when reading or changing what Heliyos workers know about the business - business context, products, pain points, value proposition, qualification criteria and custom knowledge entries - or when listing, reading, uploading or deleting files, both knowledge-base documents and attachments on records. Covers heliyos_knowledge_* and heliyos_files_*.
---

# Knowledge base and files

The knowledge base is what every worker reads about the business: five fixed texts (`business_context`, `products_information`, `pain_points`, `value_proposition`, `qualification_criteria`) and custom entries (a `label` and its `content`). Files are either `knowledge_base` documents the workers read (playbooks, pricing) or `attachment`s on records.

## Tools

### `heliyos_knowledge_get`

Read. The fixed texts and the custom entries. `"concise"` shortens each text to 1500 characters; use `"detailed"` before changing anything.

### `heliyos_knowledge_update`

Write. Sets any of the five fixed texts (plain text or Markdown). What you leave out is kept; an empty string clears one. Each text **replaces** the current one whole, so read it first when you mean to add to it. Custom entries are untouched. Workers read the change on their next run.

### `heliyos_knowledge_entries_set`

Write. Adds an entry or replaces the content of the entry with that `label` (matched case-insensitively). Required: `label`, `content` (plain text or HTML). Use it for facts the fixed texts do not cover, such as "Pricing" or "Competitors".

### `heliyos_knowledge_entries_delete`

Destructive. Removes the custom entry with that `label`. Confirm first.

### `heliyos_files_list`

Read. Files, newest first, with id, name, kind, type and size. Filter with `kind` (`knowledge_base`, `attachment`; omit for both), `record_id` and `search`. `"detailed"` adds descriptions and linked records. Page with `limit` and `cursor`.

### `heliyos_files_get`

Read. One file by `file_id`: name, kind, type, size, description and records. `"detailed"` adds a signed download link that expires about 60 seconds after the call: use it at once, and do not share it.

### `heliyos_files_upload`

Write. Uploads one file up to 10 MB. Required: `name` (with extension) and `kind`. Pass exactly one of `text` (stored as UTF-8) or `content_base64` (binary). Optional: `record_id` to attach it, `content_type` (guessed from the extension). HTML, SVG, XML, scripts and executables are refused. Calling twice stores two files.

### `heliyos_files_delete`

Destructive. Deletes one file by `file_id`. A knowledge-base file also disappears from what the workers read. Confirm first.

## Care

- Confirm before `heliyos_knowledge_entries_delete` and `heliyos_files_delete`.
- `heliyos_knowledge_update` overwrites whole texts: read, merge, then write, and show the user the new text when it changes meaning.
