---
name: heliyos-scouts
description: Use when working with what changes outside the CRM in Heliyos - the watchlist of monitored companies, Scouts that look for funding, hiring, leadership changes and other events, and the signals they find. Covers heliyos_watchlist_get, heliyos_companies_watch, heliyos_companies_unwatch, heliyos_scouts_*, heliyos_companies_scouts_* and heliyos_signals_*.
---

# Watchlist, Scouts and signals

- The **watchlist** is the companies the workers monitor: watched companies are enriched, their emails and meetings are pulled in, and their Scouts run.
- A **Scout** is a monitor with a plain-language query and a cadence. Built-in (`default`) Scouts ship with Heliyos; `custom` ones are created by the team. Each has a scope (`apply_to`): `watchlist` (every watched company), `selected_watchlist` (chosen watched companies) or `entire_web`.
- A **signal** is an event a Scout found (a funding round, a new executive), about a company, `new` until read.

Two kinds of Scout id: the global scout `id` (from `heliyos_scouts_list`, used by `heliyos_scouts_*`, `heliyos_signals_list` and `heliyos_companies_scouts_add`) and a company scout's own `id` (from `heliyos_companies_scouts_list`, for reference only).

## Pick the tool

| You need | Use |
| --- | --- |
| What is watched | `heliyos_watchlist_get` |
| Start or stop monitoring a company | `heliyos_companies_watch`, `heliyos_companies_unwatch` |
| What changed lately (unread) | `heliyos_signals_list` with `status: "new"` |
| Mark signals handled | `heliyos_signals_mark_read` |
| Which Scouts exist, one Scout's query and recent signals | `heliyos_scouts_list`, `heliyos_scouts_get` |
| A new Scout, change or pause one, delete one | `heliyos_scouts_create`, `heliyos_scouts_update`, `heliyos_scouts_delete` |
| Scouts on one company, add some, remove all | `heliyos_companies_scouts_list`, `heliyos_companies_scouts_add`, `heliyos_companies_scouts_remove` |

## Tools

### `heliyos_watchlist_get`

Read. Watched companies with ids, names and key fields, most recently created records first (not by watch date). `"detailed"` adds every field and, on the first page, watchlist statistics (tasks done, deals, meetings, actions). Page with `limit` and `cursor`.

### `heliyos_companies_watch`

Write. Adds a company `record_id` to the watchlist: enrichment, email and meeting sync and its Scouts start. Counts against the plan's watched-company limit (`heliyos_organization_get`) and uses credits. Watching an already watched company changes nothing. Ask before watching.

### `heliyos_companies_unwatch`

Destructive. Removes a company `record_id` from the watchlist. Its Scouts are deleted and monitoring stops; history (emails, meetings, notes, signals) is kept, and watching again resumes. Confirm first.

### `heliyos_signals_list`

Read. Signals, newest first, with id, date, company and summary. Filter with `company_id`, `scout_id` (global) and `status` (`new`, `read`, `archived`). `"detailed"` adds full summaries, source URLs and relevance. Page with `limit` and `cursor`. Quote the source URLs when you report a signal.

### `heliyos_signals_mark_read`

Write. Pass exactly one of `signal_ids` (1 to 20) or `company_id` (every new signal about that company). Marking a read signal again changes nothing. Mark only what the user has seen or asked to clear.

### `heliyos_scouts_list`

Read. Every Scout (no paging) with id, active flag, cadence and signal counts. Filter with `type` (`default`, `custom`), `is_active` and `apply_to`. `"detailed"` adds category, scope, effort and preview state.

### `heliyos_scouts_get`

Read. One Scout by `scout_id`: query, cadence, effort, scope, active flag, preview state and signal counts. `"detailed"` adds the full query and the 5 most recent signals.

### `heliyos_scouts_create`

Write. Creates a custom Scout and starts a preview run. Required: `name`, `category` (for example "Funding"), `query`.

- Write the `query` about "the company" for watchlist scopes (each company's name and website are added when it runs); for `entire_web`, describe the event anywhere.
- `cadence`: `daily`, `weekly` (default) or `monthly`. `effort`: `low`, `medium` (default) or `high` (costs more). `apply_to`: `watchlist` (default), `selected_watchlist` (needs `selected_company_ids` of watched companies, and `preview_company`) or `entire_web`. The scope cannot change later. `preview_lookback`: `1_month` (default), `3_months`, `6_months`.
- It stays inactive until confirmed. When `heliyos_scouts_get` shows its preview completed, check with the user, then call `heliyos_scouts_update` with `state: "confirmed"`. If the preview failed, delete it and create it again with a clearer query.
- Calling twice creates two Scouts. Runs use credits.

### `heliyos_scouts_update`

Write. Changes `name`, `category`, `query`, `cadence`, `effort` or `selected_company_ids` (replaces the list) of `scout_id`, and/or `state`: `paused` (stop everywhere), `active` (resume) or `confirmed` (activate a previewed custom Scout). Changes apply to every company it runs on.

### `heliyos_scouts_delete`

Destructive. Deletes one custom Scout and stops it everywhere; its signals are kept. Built-in Scouts cannot be deleted: pause them instead. Confirm first.

### `heliyos_companies_scouts_list`

Read. The Scouts running on one `company_id`: company scout id, global `scout_id`, `status` (`active`, `paused`, `failed`), cadence and last run. Filter with `status`.

### `heliyos_companies_scouts_add`

Write. Starts `scout_ids` (1 to 50 global ids, each active with `apply_to` `watchlist`) on one `company_id`. Setup runs in the background; check with `heliyos_companies_scouts_list`. A Scout already running there is not added twice. Uses credits.

### `heliyos_companies_scouts_remove`

Destructive. Stops and removes **every** Scout on one `company_id`; there is no per-Scout removal. Signals are kept and the company stays watched. Confirm first.

## Care

- Confirm before `heliyos_companies_unwatch`, `heliyos_scouts_delete` and `heliyos_companies_scouts_remove`.
- Watching, Scout runs and enrichment use credits; `heliyos_usage_get` (heliyos-workspace skill) shows what was spent.
