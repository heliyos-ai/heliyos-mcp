---
name: heliyos-workers
description: Use when listing, reading, creating, changing, pausing or deleting Heliyos workers (the AI agents such as Taylor and Parker, and custom ones), choosing the events or schedule that start them, or choosing the tools they may use. Covers heliyos_workers_list, heliyos_workers_get, heliyos_workers_create, heliyos_workers_update, heliyos_workers_delete, heliyos_triggers_list and heliyos_workers_tools_list.
---

# Workers

Workers are the AI agents. `default` workers ship with Heliyos; `custom` workers are built by the team. A worker has instructions, triggers that start it and the tools it may call. Its runs use credits and can change records or send email; consequential actions wait for approval.

What a worker did is in its runs: `heliyos_runs_list` with `worker_id` (heliyos-ask skill).

## Building a worker

Create or change one only when the user asks for an automation.

1. `heliyos_triggers_list` for the event names it can react to. Triggers: `task_created` (every new task), `mention` (mentioned in chat), `event` (named events in `events`, for example `task.created`, `deal.updated`, `email.received`) and `scheduled` (a `cron` and `timezone`).
2. `heliyos_workers_tools_list` for the tool names it may call. Give it only what the job needs; tools with risk `communicate`, `write_crm` or `external` act on the outside world.
3. Show the user the name, instructions, triggers and tools, then `heliyos_workers_create`. Unknown event or tool names are refused with the valid ones.

## Tools

### `heliyos_workers_list`

Read. Every worker in one page with id, type, active flag, description and triggers (`"detailed"`). Filter with `type` (`default`, `custom`) and `is_active`.

### `heliyos_workers_get`

Read. One worker by `worker_id`: name, type, active flag, description, triggers and instructions (cut at 1500 characters unless `"detailed"`). `"detailed"` adds the full instructions, its tools, read-only and memory flags, file scope and times. Read it before any update.

### `heliyos_workers_create`

Write. Required: `name` (unique; a repeat fails with CONFLICT), `instructions` (Markdown). Optional: `description`, `is_active` (default true), `read_only` (may read but never change data), `memory_enabled`, `triggers`, `tool_names`. Files are configured in the web app. Confirm with the user first.

### `heliyos_workers_update`

Write. Changes `worker_id`; what you leave out is kept.

- Custom workers: `name`, `instructions`, `description`, `is_active`, `read_only`, `memory_enabled`, `triggers`, `tool_names`. Default workers: only `instructions`, `description`, `is_active`, `memory_enabled` and `triggers` (their built-in triggers stay).
- `triggers` and `tool_names` **replace** the current set: read `heliyos_workers_get` `"detailed"` and send the full list.
- `is_active: false` pauses a worker.

### `heliyos_workers_delete`

Destructive. Deletes a custom worker and its schedules; past runs are kept. Default workers cannot be deleted: pause them. Confirm first.

### `heliyos_triggers_list`

Read. The events a worker can subscribe to, with meaning and object, plus the mention and schedule kinds, in one page. Filter with `kind` (`event`, `mention`, `schedule`) and `object_type`.

### `heliyos_workers_tools_list`

Read. Tools a worker may be given: Heliyos's own (`source: builtin`) and connected integrations' actions (`source: action`), each with a risk class and provider. Filter with `source`, `provider` (for example `mailbox`, `hubspot`, `google-drive`) and `search`. `"detailed"` adds each tool's input schema.

## Care

- Confirm before `heliyos_workers_delete`, `heliyos_workers_create`, and `heliyos_workers_update` with `tool_names` or `triggers` (they replace the set).
- An active worker spends credits on every run it starts.
