---
name: heliyos-ask
description: Use when handing a job or question to Heliyos and its workers in plain language with heliyos_ask, following a run until it finishes, or reviewing what worker runs did - chats, task runs and automatic runs. Covers heliyos_ask, heliyos_runs_get and heliyos_runs_list.
---

# Ask Heliyos and follow runs

`heliyos_ask` hands a question or job to the Heliyos orchestrator, which plans and delegates to the workers. Every chat, task run and automatic run is a **run** with a `run_id`.

Prefer a specific tool when one exists: it is cheaper, faster and easier for the user to check. Use `heliyos_ask` for work that spans many records or needs the workers' judgement ("summarise what changed across my top accounts this week", "draft follow-ups for the Globex thread").

Run statuses: `queued`, `running` (in progress); `awaiting_approval`, `paused`, `waiting`, `scheduled` (waiting on a person or a time); `completed`, `failed`, `skipped`, `cancelled`, `stopped` (finished).

## Tools

### `heliyos_ask`

Destructive. Sends `message` (the question or instruction). Pass `thread_id` from an earlier answer to continue that conversation.

- It can read and act on the whole workspace: change records and tasks, draft or send email. Consequential actions wait for approval in Heliyos. Confirm jobs that change things with the user first.
- Waits up to 90 seconds. A finished run returns its answer and `run_id`. Otherwise it returns `run_id`, `status`, `thread_id` and the text "Still running": follow with `heliyos_runs_get`.
- Runs use credits; calling twice starts two runs. The client's tool timeout must be at least 120 seconds.

### `heliyos_runs_get`

Read. One run by `run_id` (from `heliyos_ask`, `heliyos_tasks_run`, `heliyos_tasks_get` or `heliyos_runs_list`): status, `done`, steps (one line each), reviews waiting on a person, credits used, and the answer once there is one.

- `wait: true` waits up to 30 seconds. Call again with `wait: true` while `done` is false.
- If the status is `awaiting_approval`, `paused`, `waiting` or `scheduled`, stop polling: the run moves only when someone decides its reviews (heliyos-reviews skill) or its time comes. `wait: true` returns at once then.
- `"detailed"` adds each step's raw input, output and error, plus the run title and workers. Use it to explain a failure.

### `heliyos_runs_list`

Read. Runs, newest first, with id, status, title and start time. Filter with `status`, `task_id`, `worker_id`, `company_id`, `since` and `until`. `sort` on `createdAt`, `updatedAt`, `status`, `title` or `surface`. `"detailed"` adds task, workers and tool calls. Page with `limit` and `cursor`.

## Care

- `heliyos_ask` can change data and send email on the user's behalf: confirm jobs that change things before asking, and never approve the resulting reviews without the user.
- Do not start a second `heliyos_ask` for the same job while the first is still running; follow its `run_id`.
