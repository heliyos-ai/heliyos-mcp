---
name: heliyos-tasks
description: Use when listing, reading, creating, updating, deleting or running Heliyos tasks - follow-ups, to-dos and jobs for the team or for workers - or reading a task's activity. Covers heliyos_tasks_list, heliyos_tasks_get, heliyos_tasks_create, heliyos_tasks_update, heliyos_tasks_delete, heliyos_tasks_run and heliyos_tasks_events.
---

# Tasks

A task is a piece of work for people and workers, optionally linked to up to 10 records. Statuses: `backlog`, `in_progress`, `scheduled_for_later` (a worker set a wake-up for it), `on_hold` (waiting on a person or an event), `completed`, `cancelled`. Priorities: `none`, `low`, `medium`, `high`, `urgent`.

## Pick the tool

| You need | Use |
| --- | --- |
| Open work on an account, a person's tasks, or tasks in a status | `heliyos_tasks_list` |
| One task's description, assignees, workers and run | `heliyos_tasks_get` |
| A new follow-up | `heliyos_tasks_create` |
| To change status, priority, due date, text or links | `heliyos_tasks_update` |
| Workers to act on a task now | `heliyos_tasks_run` |
| Who changed the task and when | `heliyos_tasks_events` |
| What the workers did on it | `heliyos_runs_list` with `task_id` (heliyos-ask skill) |

## Tools

### `heliyos_tasks_list`

Read. Tasks, newest first, with id, title, status, priority, due date and whether workers are running.

- Filter with `record_id`, `assignee_id` (a `user_id` from `heliyos_team_members_list` `"detailed"`), `status` and `search`. Page with `limit` and `cursor`.
- `"detailed"` adds assignees, workers and linked records.

### `heliyos_tasks_get`

Read. One task by `task_id`: title, status, priority, due date, assignees and workers, the workers' run status and `run_id`, linked records and its description (cut at 1500 characters unless `"detailed"`).

### `heliyos_tasks_create`

Write. Required: `title`. Optional: `description` (plain text), `status` (default `backlog`), `priority`, `due_date` (ISO date or date-time), `record_ids` (1 to 10, each checked first).

- Creating a task can start workers that subscribe to new tasks.
- Calling it twice creates two tasks; after a failure, list before retrying.
- To have workers act now, call `heliyos_tasks_run` with the returned id.

### `heliyos_tasks_update`

Write. Changes `title`, `description`, `status`, `priority`, `due_date` or `record_ids` of `task_id`; the rest is kept. Status `completed` marks it finished. `record_ids` **replaces** the links: pass every record it should stay linked to.

### `heliyos_tasks_delete`

Destructive. Permanently deletes one task by `task_id`. Confirm first. To close a task without deleting it, set its status to `cancelled` with `heliyos_tasks_update`.

### `heliyos_tasks_run`

Destructive. Starts the workers on `task_id` now and marks it in progress. If a run is already open it returns that run. Returns `run_id`.

- Runs use credits and can change records or send email (consequential actions wait for approval). Ask the user first.
- Follow it with `heliyos_runs_get` (`run_id`, `wait: true`). A run waiting on a person only moves when someone decides its review (heliyos-reviews skill).

### `heliyos_tasks_events`

Read. The change history of `task_id`: who changed what and when, newest first. `"detailed"` adds changed field paths. Page with `limit` and `cursor`.

## Care

- Confirm before `heliyos_tasks_delete` and `heliyos_tasks_run`.
- `heliyos_tasks_update` with `record_ids` replaces the links.
