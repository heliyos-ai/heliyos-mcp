---
name: heliyos-reviews
description: Use when a Heliyos worker is waiting for a person - an email draft, a deal change, a meeting to book, a task, a document or a question the worker asked - to list pending reviews, read one in full, and approve or reject it. Also when a run is stuck in awaiting_approval, paused, waiting or scheduled. Covers heliyos_reviews_list, heliyos_reviews_get and heliyos_reviews_decide.
---

# Reviews

Important worker actions wait for a person. A review holds the worker's proposal and reasoning. Approving does the thing (sends the email, changes the deal, books the meeting, lets a paused run continue); rejecting discards it and tells the worker why. A review is decided once.

Review types: `deal_update`, `email_draft`, `meeting_scheduled`, `task`, `document`, `decision` (questions and ad-hoc approvals), `classification_label`, or a tool name for a paused tool call.

## The flow

1. Find: `heliyos_reviews_list` (pending by default), or the review ids that `heliyos_runs_get` names for a run.
2. Read: `heliyos_reviews_get` with `"detailed"`.
3. Show the user what the worker proposes: recipients, subject and body of an email; the deal's fields before and after; the meeting time and attendees; the question asked.
4. Decide only on the user's clear answer: `heliyos_reviews_decide`.

A run in `awaiting_approval`, `paused`, `waiting` or `scheduled` only moves when its review is decided. Polling will not change it.

## Tools

### `heliyos_reviews_list`

Read. Reviews, newest first, pending by default. Filter with `status` (`pending`, `approved`, `rejected`), `type` and `object_id` (a record or task). Each shows id, type, title, summary, worker, `run_id` and records. `"detailed"` adds reasoning and the draft or deal details. Page with `limit` and `cursor`.

### `heliyos_reviews_get`

Read. One review by `review_id` with everything needed to decide: proposal and reasoning, the draft email (subject, recipients, body) or the deal's fields before and after, records and run, and once decided the comment and outcome. `"concise"` cuts long texts at 400 characters; use `"detailed"` before deciding.

### `heliyos_reviews_decide`

Destructive. Decides `review_id` with `decision` `approved` or `rejected`.

- `feedback` tells the worker what to change or why it was rejected; `comment` is kept on the review.
- `data` (deal_update, approved only): the deal's fields as the user confirmed or edited them.
- `args` (paused tool call, approved only): the tool's arguments as the user edited them.
- Approving acts on the user's behalf and cannot be undone. A second decision on the same review fails.

## Care

- Never call `heliyos_reviews_decide` with `approved` on a review the user has not seen in full. Read it with `heliyos_reviews_get`, show it, and wait for a clear yes.
- When the user is unsure, leave the review pending for them to decide in Heliyos rather than rejecting it.
