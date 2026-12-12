---
name: heliyos
description: Use first when working in a Heliyos workspace through the heliyos MCP tools (any heliyos_* tool) - accounts, people and deals, emails, meetings and transcripts, notes, tasks, Scouts and signals, reviews, workers, the knowledge base or workspace settings. Says which Heliyos module skill to load for the job, the ids to carry between calls, and what needs the user's confirmation.
---

# Working in Heliyos

Heliyos is the AI operating system for revenue: one self-updating memory of every customer relationship, with AI workers that act alongside the team. The `heliyos_*` tools act on one workspace, the one the API key belongs to, with admin rights.

## Load the module skill for the job

Each module skill says when to use each of its tools, how to call it and what to watch out for. Load the one that matches the job before calling its tools; load several when the job spans modules.

| Job | Skill | Tools |
| --- | --- | --- |
| Find, read, create, change or delete companies, people, deals and custom records; objects and fields | `heliyos-records` | `heliyos_records_*`, `heliyos_objects_*`, `heliyos_fields_*` |
| Emails, meetings, meeting transcripts, an account's timeline, who changed what | `heliyos-activity` | `heliyos_interactions_*`, `heliyos_records_timeline`, `heliyos_records_events` |
| Notes | `heliyos-notes` | `heliyos_notes_*` |
| Tasks, and running workers on a task | `heliyos-tasks` | `heliyos_tasks_*` |
| Watchlist, Scouts and signals | `heliyos-scouts` | `heliyos_watchlist_get`, `heliyos_companies_*`, `heliyos_scouts_*`, `heliyos_signals_*` |
| Worker actions waiting for a person | `heliyos-reviews` | `heliyos_reviews_*` |
| Handing a job to Heliyos, following runs | `heliyos-ask` | `heliyos_ask`, `heliyos_runs_*` |
| Building or changing workers | `heliyos-workers` | `heliyos_workers_*`, `heliyos_triggers_list` |
| Knowledge base and files | `heliyos-knowledge` | `heliyos_knowledge_*`, `heliyos_files_*` |
| Workspace, team, notifications, credit usage, label groups | `heliyos-workspace` | `heliyos_organization_get`, `heliyos_team_members_*`, `heliyos_notification_settings_*`, `heliyos_usage_get`, `heliyos_labels_*` |

## Work in this order

1. **Records first.** Turn names into ids with `heliyos_records_lookup` before anything else.
2. **Read before you act.** What happened: `heliyos_records_timeline`, `heliyos_interactions_list`, and for what was said in a meeting `heliyos_interactions_transcript` read to the end. What changed outside: `heliyos_signals_list`.
3. **Record what you learned** with `heliyos_notes_create`, and what must happen next with `heliyos_tasks_create`, linked to the records.
4. **Ask Heliyos last**, for work that spans many records or needs the workers' judgement: `heliyos_ask`, then `heliyos_runs_get` until done. Prefer the specific tool when one exists.

## Ids to carry between calls

| From | Id | Use it in |
| --- | --- | --- |
| `heliyos_records_lookup`, `heliyos_records_list` | record `id` | `heliyos_records_get`, `heliyos_records_update`, `record_ids` on notes and tasks, `record_id` on timeline, interactions, files and watch tools, `company_id` on scout and signal tools |
| `heliyos_objects_list` | `schema_id` | `heliyos_records_list` and `heliyos_records_create` for custom objects |
| `heliyos_objects_get` | `field_id` | `heliyos_fields_update`, `heliyos_fields_delete` |
| `heliyos_interactions_list`, `heliyos_records_timeline` | interaction `id` | `heliyos_interactions_get`, `heliyos_interactions_transcript` |
| `heliyos_workers_list` | worker `id` | `heliyos_workers_get`, `heliyos_workers_update`, `heliyos_runs_list` (`worker_id`) |
| `heliyos_tasks_create`, `heliyos_tasks_list` | task `id` | `heliyos_tasks_update`, `heliyos_tasks_run`, `heliyos_tasks_events`, `object_id` on `heliyos_reviews_list` |
| `heliyos_tasks_run`, `heliyos_ask` | `run_id` | `heliyos_runs_get` |
| `heliyos_reviews_list`, `heliyos_runs_get` | review `id` | `heliyos_reviews_get`, `heliyos_reviews_decide` |
| `heliyos_triggers_list` | trigger `name` | `events` of an event trigger on `heliyos_workers_create` / `heliyos_workers_update` |
| `heliyos_workers_tools_list` | tool `name` | `tool_names` on `heliyos_workers_create` / `heliyos_workers_update` |
| `heliyos_ask` | `thread_id` | the next `heliyos_ask` in the same conversation |
| `heliyos_scouts_list` | scout `id` | `heliyos_scouts_get`, `heliyos_signals_list` (`scout_id`), `heliyos_companies_scouts_add` |
| `heliyos_signals_list` | signal `id` | `heliyos_signals_mark_read` |
| `heliyos_files_list` | file `id` | `heliyos_files_get`, `heliyos_files_delete` |
| `heliyos_knowledge_get` | entry `label` | `heliyos_knowledge_entries_set`, `heliyos_knowledge_entries_delete` |
| `heliyos_team_members_list` | `membership_id`, user id | `heliyos_team_members_change_role`, `heliyos_team_members_remove`; user id as `assignee_id` on `heliyos_tasks_list` |

Lists return `next_cursor` when there is more. Pass it back as `cursor`, with the same `limit`, to read the next page. Do not guess ids.

## Review and approval

Important worker actions wait for a person. A run in `awaiting_approval`, `paused`, `waiting` or `scheduled` only moves when someone decides its review, so polling will not change it. `heliyos_runs_get` names the pending review ids; read each with `heliyos_reviews_get`, show the user what the worker proposes, and only on their clear yes call `heliyos_reviews_decide` with `approved`. Otherwise `rejected` with `feedback`, or leave it for the user to decide in Heliyos. A run is finished when its status is `completed`, `failed`, `skipped`, `cancelled` or `stopped`.

## Care

- Tools marked destructive (`heliyos_records_delete`, `heliyos_notes_delete`, `heliyos_tasks_delete`, `heliyos_labels_delete`, `heliyos_files_delete`, `heliyos_scouts_delete`, `heliyos_companies_scouts_remove`, `heliyos_companies_unwatch`, `heliyos_team_members_remove`, `heliyos_fields_delete` (drops the value on every record), `heliyos_workers_delete`, `heliyos_knowledge_entries_delete`, and the experimental `heliyos_objects_delete`) remove data or stop work and cannot be undone. Confirm with the user first.
- `heliyos_labels_update` with `values`, `heliyos_fields_update` with `options` and `heliyos_workers_update` with `tool_names` replace the whole set, and `heliyos_tasks_run` starts workers that can change records and send email (consequential actions wait for approval in Heliyos). Confirm these with the user first.
- `heliyos_reviews_decide` with `approved` sends the email, changes the deal or lets the worker act, on the user's behalf and for good. Never approve a review the user has not seen.
- Runs, scouts, enrichment and watching a company use credits. `heliyos_usage_get` shows what was spent.
- The API allows 60 requests per minute per key. Prefer one list call over many get calls.
- When a tool returns an error, its text says how to fix the input. Read it before you retry.
