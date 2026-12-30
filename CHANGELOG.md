# Changelog

All notable changes to `@heliyos/heliyos-mcp` are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.1.3]

### Added

- The Glama listing in the README: a score badge, and a section on trying the server online before installing it.

## [1.1.2]

### Added

- A support address, support@heliyos.ai, in the README, the security policy, the code of conduct and the package metadata.

## [1.1.1]

### Fixed

- The npm version badge in the README shows this package's version. It pointed to a package name that does not exist.

## [1.1.0]

### Added

- `heliyos_interactions_transcript` reads a meeting's recorded transcript: speaker turns in order, each with its timestamp, speaker and what was said. Pages end between turns, and a turn longer than a whole page is split across pages (at a space when it has one) with its `part` marked, so following `next_cursor` to the end returns every character exactly once. Nothing is cut. A meeting with no stored transcript returns no turns and its `meeting_status`.
- Module skills, one per tool family (`heliyos-records`, `heliyos-activity`, `heliyos-notes`, `heliyos-tasks`, `heliyos-scouts`, `heliyos-reviews`, `heliyos-ask`, `heliyos-workers`, `heliyos-knowledge`, `heliyos-workspace`), say when and how to use every tool and are loaded only when the job needs them. The `heliyos` skill now routes to them and keeps the shared ids and confirmation rules.
- `heliyos_interactions_get` and `heliyos_interactions_list` return `meeting_status` and `transcript_turns` for meetings, and `key_takeaways` in `detailed`.
- `heliyos_tasks_list` filters by assignee with `assignee_id` (a user id from `heliyos_team_members_list`).
- An update notice. Once a day the server asks the public npm registry for the newest version, in the background and with no key or workspace data. When a newer release exists, the first tool result of the session ends with one line naming it, how to update and where the changelog is, so the agent can tell the user. `HELIYOS_MCP_UPDATE_CHECK=0` turns it off; it is also off when `CI` or `NO_UPDATE_NOTIFIER` is set.

### Changed

- Every install command, plugin manifest and one-click install link runs `@heliyos/heliyos-mcp@latest`, so restarting the client starts the newest release. Existing setups keep working; change `@heliyos/heliyos-mcp` to `@heliyos/heliyos-mcp@latest` in your client's configuration to get updates on restart.
- Tool descriptions use Heliyos's own names for the services behind a trigger or tool, the values the Heliyos API now returns: `heliyos_triggers_list` describes trigger sources as `mailbox`, `meetings` and `connector`, and `heliyos_workers_tools_list` describes providers (and its `provider` filter) as `mailbox`, `google-drive`, `onedrive`, `hubspot`, `web`, `web-research` and `builtin`.
- The bundled OpenAPI documents are synced with the current Heliyos API (mailbox and connector sign-in routes, realtime routes).
- The bundled auth OpenAPI document is synced again: one-time signup and password-reset tokens travel in the JSON body (`POST /v1/auth/signups/lookup`, `/signups/complete`, `/signups/join`, `/password-resets/confirm`), so the token-in-path routes are gone, and `GET /v1/auth/sessions/current` is listed. No tool calls these routes.

### Fixed

- `next_steps` on `heliyos_interactions_get` and `heliyos_interactions_list` is the meeting's next steps. Next steps stored as a list were dropped and the key takeaways were returned in their place.
- The server re-executes itself on the newest Node 20+ it can find when a client starts it with an older Node (a version manager's default, for example), instead of failing before the MCP handshake; it explains what to install when none exists.
- `--version` prints the package version without starting a server, so `npx -y @heliyos/heliyos-mcp --version` warms the npx cache before a client's first start.
- The Claude Code install documentation passes the API key with `--config`; the CLI does not prompt for it.

### Security

- Trailing slashes are trimmed from `HELIYOS_BASE_URL` without a regular expression, so an unusual value can no longer make startup slow (CodeQL `js/polynomial-redos`).
- Requests to the Heliyos API no longer follow redirects, like file uploads already did. A redirect fails the call with a `NETWORK` error, so the API key and request body are only ever sent to `HELIYOS_BASE_URL`.

## [1.0.0]

First public release.

### Added

- 73 tools, plus 4 behind `HELIYOS_MCP_EXPERIMENTAL=1`, covering records, objects and fields, timeline and activity, emails and meetings, notes, tasks, scouts and signals, the watchlist, labels, reviews, workers with their trigger and tool catalogs, the knowledge base and files, team members, notification settings, usage, and `heliyos_ask` for handing a job to Heliyos.
- A `heliyos://records/{id}` resource template and two prompts, `prepare_account_review` and `daily_pipeline_summary`.
- A Claude Code plugin with a marketplace manifest and an agent skill, plus Cursor and portable Agent Plugins manifests, and a `server.json` for the MCP registry.
- Request validation against the Heliyos OpenAPI documents before anything is sent, keyset and page cursors with one `next_cursor` convention, a 120 second tool budget with one retry on rate limiting, and redaction of credentials from every result.

[Unreleased]: https://github.com/heliyos-ai/heliyos-mcp/compare/v1.0.0...HEAD
[1.1.3]: https://www.npmjs.com/package/@heliyos/heliyos-mcp/v/1.1.3
[1.1.2]: https://www.npmjs.com/package/@heliyos/heliyos-mcp/v/1.1.2
[1.1.1]: https://www.npmjs.com/package/@heliyos/heliyos-mcp/v/1.1.1
[1.1.0]: https://www.npmjs.com/package/@heliyos/heliyos-mcp/v/1.1.0
[1.0.0]: https://github.com/heliyos-ai/heliyos-mcp/releases/tag/v1.0.0
