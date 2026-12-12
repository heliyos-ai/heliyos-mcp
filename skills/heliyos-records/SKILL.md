---
name: heliyos-records
description: Use when finding, reading, creating, updating or deleting Heliyos records (companies, people, deals and custom objects), enriching a person, or changing the data model - listing objects, reading their field keys, adding or changing custom objects and fields. Covers heliyos_records_*, heliyos_objects_* and heliyos_fields_*.
---

# Records, objects and fields

A **record** is one company, person, deal or custom-object row. An **object** is a record type (its `object_type` is `company`, `person`, `deal` or `custom`; custom objects also need a `schema_id`). A **field** is a column of an object, written with its field `key` in record `fields`.

## Pick the tool

| You need | Use |
| --- | --- |
| The id of a record the user named | `heliyos_records_lookup` |
| Records that match conditions, or a page to browse | `heliyos_records_list` |
| Every field and the linked records of one record | `heliyos_records_get` with `"detailed"` |
| To add, change or delete records | `heliyos_records_create`, `heliyos_records_update`, `heliyos_records_delete` |
| Which objects exist and their `schema_id` | `heliyos_objects_list` |
| An object's field keys, types, options and `field_id`s | `heliyos_objects_get` |
| A new column, or to change or drop one | `heliyos_fields_create`, `heliyos_fields_update`, `heliyos_fields_delete` |

Before writing fields you have not seen, read the keys with `heliyos_objects_get`. Unknown keys are refused with the valid ones, so read the error and retry.

## Tools

### `heliyos_records_lookup`

Read. Turns a name into ids. Matches `query` against the name (case-insensitive; exact and prefix matches first) or the secondary value (domain, email, job title or stage).

- Required: `object_type`, `query`. Optional: `schema_id`, `limit` (default 20), `response_format`.
- Searches the 2000 most recently updated records. For older ones use `heliyos_records_list` with `search`.
- Several matches: show them and ask which one, unless the domain or email settles it. Never guess an id.

### `heliyos_records_list`

Read. Records of one object, newest updated first.

- `object_type` (+ `schema_id` for custom). `search` for free text. `filters`: up to 20 `{field, operator, value}` conditions joined by `match` (`all` or `any`). Operators: `contains`, `notContains`, `startsWith`, `endsWith`, `equals`, `notEquals`, `empty`, `notEmpty`, `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual`, `after`, `before`. Example: `[{field: "stage", operator: "equals", value: "Won"}]`.
- `sort` by a field key; with a sort, pass the returned cursor back unchanged. Page with `limit` (1 to 100) and `cursor`, keeping the same limit.
- `"detailed"` returns every field and linked records.

### `heliyos_records_get`

Read. One record by `record_id`. `"concise"` returns name, key fields and a count of linked records; `"detailed"` returns every field, linked records with ids (a person's company, a company's deals) and created and updated times.

### `heliyos_records_create`

Write. Creates one record from `object_type` (+ `schema_id`) and `fields` keyed by field key (for example `company_name`, `domain`, `people_name`, `email`, `deal_name`, `stage`). `relationships` in `fields` takes record ids to link.

- Look it up first: calling twice creates two records.
- Creating a company can start automatic enrichment, which uses credits when automatic enrichment is on.

### `heliyos_records_update`

Write. Changes some fields of `record_id`; fields left out keep their values, `null` clears one. `relationships` only adds links, it never removes them.

### `heliyos_records_delete`

Destructive. Permanently deletes 1 to 100 records of one `object_type` by `record_ids`. Ids of other objects are ignored silently, and the count returned is the ids sent, not a confirmation. Confirm with the user first, naming the records.

### `heliyos_records_enrich`

Write, experimental (only with `HELIYOS_MCP_EXPERIMENTAL=1`). Fills public profile data (job title, LinkedIn and similar) into one **person** record by `record_id`. Costs 20 credits a call: confirm first. Companies are enriched by watching them (heliyos-scouts skill).

### `heliyos_objects_list`

Read. Every object with its `schema_id`, `object_type`, record count and field count, in one page. `"detailed"` adds field keys. Call it before working with a custom object.

### `heliyos_objects_get`

Read. One object's fields: `key`, `field_id`, label, type, required. `"detailed"` adds select options, hidden and AI-filled flags and relationship targets. Required: `object_type` (+ `schema_id` for custom).

### `heliyos_objects_create`

Write, experimental. Creates a custom object from `name` (+ `description`, `icon`). It starts with one text field and one empty record. Check `heliyos_objects_list` first: calling twice creates two. Add columns with `heliyos_fields_create`.

### `heliyos_objects_update`

Write, experimental. Renames a custom object or changes its `description` or `icon` by `schema_id`. Fields are not changed here.

### `heliyos_objects_delete`

Destructive, experimental. Deletes a custom object **and every record in it**. Built-in objects are refused. Confirm first, naming the object and its record count from `heliyos_objects_list`.

### `heliyos_fields_create`

Write. Adds a column to an object. Required: `object_type` (+ `schema_id`), `label`, `type` (`text`, `richText`, `number`, `currency`, `rating`, `checkbox`, `date`, `timestamp`, `select`, `multiSelect`, `url`, `email`, `phone`, `user`, `image`, `file`).

- `select` and `multiSelect` need `options`. `key` is derived from the label unless given, and must be new.
- `ai_prompt` makes an AI column the workers fill (text, richText, number, date, select, multiSelect or checkbox). Back-filling existing records is started in the web app and uses credits.
- `visibility: "private"` shows it only to owners and admins. Relationship fields are created in the web app.

### `heliyos_fields_update`

Destructive. Changes a field by `field_id` (from `heliyos_objects_get`): `label`, `description`, `options`, `required`, `hidden`, `ai_prompt` or `type`. The key never changes.

- `options` **replaces** the allowed values; records holding a removed value keep it as stale text. Read the current options first and send the full list.
- A `type` change is refused when existing values do not fit.

### `heliyos_fields_delete`

Destructive. Deletes a field by `field_id` **and its value on every record**. Built-in required fields are refused. Confirm first, naming the field and the object.

## Care

- Confirm with the user before `heliyos_records_delete`, `heliyos_objects_delete`, `heliyos_fields_delete` and `heliyos_fields_update` with `options` or `type`. None can be undone.
- `heliyos_records_enrich` and creating a company can use credits.
- Prefer one `heliyos_records_list` with filters over many `heliyos_records_get` calls: the API allows 60 requests a minute.
