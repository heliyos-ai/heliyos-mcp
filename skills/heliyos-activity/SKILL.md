---
name: heliyos-activity
description: Use when you need what happened with an account in Heliyos - its emails and meetings, a meeting's full transcript (who said what, when), meeting summaries, next steps and key takeaways, the AI-written timeline of a company, person or deal, or the audit trail of who changed which field. Covers heliyos_records_timeline, heliyos_records_events, heliyos_interactions_list, heliyos_interactions_get and heliyos_interactions_transcript.
---

# Activity: emails, meetings, transcripts and history

Everything here is read-only. Start from a record id (`heliyos_records_lookup`, in the heliyos-records skill) or an interaction id.

## Pick the tool

| You need | Use |
| --- | --- |
| A quick briefing on an account before acting | `heliyos_records_timeline` |
| The emails and meetings of a record, or all recent ones | `heliyos_interactions_list` |
| One email thread or meeting with its full summary, next steps and takeaways | `heliyos_interactions_get` |
| What was actually said in a meeting | `heliyos_interactions_transcript` |
| Who changed which field, and when | `heliyos_records_events` |

A meeting's summary, next steps and key takeaways are AI-written from its transcript. When the user asks what was said, decided or promised, read the transcript itself rather than the summary.

## Tools

### `heliyos_records_timeline`

Read. The AI-written story of one company, person or deal: a current relationship summary and dated entries (emails, meetings, deal moves), newest first.

- Call with `record_id`. `response_format: "detailed"` gives full entry text instead of 300 characters. Page with `limit` and `cursor`.
- Use it to brief yourself, not as evidence. Entries are summaries; quote emails and meetings from `heliyos_interactions_get` and `heliyos_interactions_transcript`.

### `heliyos_records_events`

Read. The audit trail of one record: each change, who made it (a person or a worker), and a one-line summary.

- Call with `record_id`. Narrow with `operation_types` (`CREATE`, `UPDATE`, `DELETE`), `event_types` (`AUDIT` for field changes, `INTERACTION` for emails and meetings, `ENRICHMENT`), `since` / `until` (ISO dates; a date alone includes that whole UTC day) and `search`.
- `response_format: "detailed"` adds the paths of the changed fields.
- Use it to answer "who changed the deal stage" or "what did the worker update". A task's history is `heliyos_tasks_events` (heliyos-tasks skill).

### `heliyos_interactions_list`

Read. Synced emails and meetings, newest first.

- Filter with `record_id` (only those linked to a company, person or deal), `channel` (`email` or `meeting`) and `search` (subjects, titles and summaries). Order with `sort` on `last_message`, `start_time` or `created_at`.
- Each meeting carries `meeting_status` and `transcript_turns`. `response_format: "detailed"` adds participants, `next_steps` and `key_takeaways`.
- An interaction is linked to the records in its `record_ids`, usually the company and people. If listing by a deal returns nothing, try the deal's company.

### `heliyos_interactions_get`

Read. One email thread or meeting by `interaction_id`: subject or title, time, AI summary, sentiment, linked records, participants, `next_steps` and `key_takeaways` (both one point per line), and for meetings `meeting_status` and `transcript_turns`.

- `response_format: "detailed"` returns the full summary; `"concise"` cuts it at 300 characters.
- `transcript_turns` greater than 0 means a transcript is stored. Read it with `heliyos_interactions_transcript`.
- A meeting can have a transcript but no summary yet. An empty summary does not mean nothing was said; check `transcript_turns`.

### `heliyos_interactions_transcript`

Read. The recorded transcript of one meeting: numbered turns in order, each with `timestamp` (minutes and seconds from the meeting start, `MM:SS`; minutes keep counting past 60, for example `75:12`), `speaker` and `dialogue` (exactly what was said, as stored).

- Call with the meeting's `interaction_id`. Then call again with `cursor` set to `next_cursor`, unchanged, until `next_cursor` is absent. The text ends with "This is the end of the transcript." on the last page.
- Nothing is cut. A page ends between turns. A single turn longer than a whole page is split across pages: each piece has `part` ({`from_char`, `to_char`, `of_chars`}) and later pieces show "(continued)". Join the pieces in order to get the whole turn.
- `limit` (1 to 500, default 500) caps turns per page; leave it at the default unless you only need the start.
- `total_turns: 0` with no turns means no transcript is stored. Report the `meeting_status` (for example `NOT_STARTED`, `RECORDING_NOT_PERMITTED`, `ABANDONED`, `ERROR`) instead of guessing.
- Refused for an email: only meetings have transcripts.

## Reading a meeting end to end

1. Find it: `heliyos_interactions_list` with `record_id` of the company and `channel: "meeting"`, or `search` by title.
2. Check it: `heliyos_interactions_get` for `meeting_status` and `transcript_turns`.
3. Read it: `heliyos_interactions_transcript`, following `next_cursor` to the end. Do not summarise, list action items or quote from a partial read; if you stop early, say which turns you read (`from_turn` to `to_turn` of `total_turns`).
4. Attribute: quote speakers and timestamps as given. A speaker is named as the meeting recorded them, which may differ from the person's record in Heliyos.

## Care

All tools here are read-only. Transcripts and emails are customer conversations: quote only what the user needs, and do not paste whole transcripts into notes, tasks or emails unless asked.
