---
name: heliyos-workspace
description: Use when looking at or administering the Heliyos workspace itself - its name, plan and limits, team members and invitations and their roles, notification email settings, credit usage, and the classification label groups workers apply to emails and meetings. Covers heliyos_organization_get, heliyos_team_members_*, heliyos_notification_settings_*, heliyos_usage_get and heliyos_labels_*.
---

# Workspace administration

The API key acts on one workspace with admin rights. These tools read and change the workspace's setup, not its customer data.

## Tools

### `heliyos_organization_get`

Read. The workspace: id, name, billing status, plan, member count, how many companies, people and deals it holds, and watched companies out of the plan's limit. Call it first to orient yourself or before watching companies.

### `heliyos_team_members_list`

Read. Joined members and pending invitations with `membership_id`, email, name, `role` (`OWNER`, `ADMIN`, `MEMBER`) and status (`active`, `invited`, `declined`, `revoked`). Filter with `role` and `search`. `"detailed"` adds user ids (the `assignee_id` of `heliyos_tasks_list`) and invitation dates.

### `heliyos_team_members_invite`

Write. Emails an invitation to `email` with `role` `ADMIN` or `MEMBER` (`OWNER` cannot be granted with an API key). A pending invitation to the same email fails with CONFLICT: list first. Confirm the address and role with the user.

### `heliyos_team_members_change_role`

Write. Sets `membership_id` to `ADMIN` or `MEMBER`. Owners' roles cannot be changed with an API key. Confirm first.

### `heliyos_team_members_remove`

Destructive. Removes a member or cancels an invitation by `membership_id`; they lose access at once. The last owner cannot be removed. Confirm first.

### `heliyos_notification_settings_get`

Read. Whether notification emails are on, who receives them (`notify_emails`) and which `event_types` notify, each `immediate` or `daily`.

### `heliyos_notification_settings_update`

Write. Each key you pass **replaces** that setting: `is_active`, `notify_emails` (the full recipient list) and `event_types` (the full list of `{type, frequency}`; types `task.created`, `task.updated`, `deal.created`, `deal.updated`, `deal.approval`, `leadset.created`, `leadset.records.available`, `organization.daily_summary`, `scout.signal_detected` (always immediate), `integration.not_synced`). Read the current settings first and send complete lists.

### `heliyos_usage_get`

Read. Credit usage, newest first: when, by which `feature` (`company_enrichment`, `people_enrichment`, `leadset_enrichment`, `leadset_match`, `worker_run`, `scout`, `meeting_analysis`, `ai_column`, `agent_operation`), how many credits and on which record. Filter with `from`, `to`, `feature`, `record_id` and `search`. `"detailed"` adds descriptions and sources. Usage cannot be changed through the API.

### `heliyos_labels_list`

Read. Classification label groups (for example Intent with values Pricing and Support) the workers apply to emails and meetings, with each group's id, active flag and values with their ids. Filter with `is_active` and `search`. `"detailed"` adds descriptions.

### `heliyos_labels_create`

Write. Creates a group from `name`, `description` (the workers read it to decide which value applies), `values` and `is_active` (default true). Calling twice creates two groups: list first.

### `heliyos_labels_update`

Destructive. Changes `label_id`'s `name`, `description`, `is_active` or `values`. `values` **replaces** the group's values: pass each value to keep with its existing `id`; a value without an id is created new even if the name matches. Values left out are removed, and emails and meetings classified with them lose that label. To pause a group, set `is_active: false`.

### `heliyos_labels_delete`

Destructive. Deletes a label group and its values. To stop the workers applying it but keep it, use `heliyos_labels_update` with `is_active: false`. Confirm first.

## Care

- Confirm before `heliyos_team_members_remove`, `heliyos_labels_delete` and `heliyos_labels_update` with `values`.
- Invitations email a real person: confirm the address and role.
