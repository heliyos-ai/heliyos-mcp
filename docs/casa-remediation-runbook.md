# CASA remediation runbook: heliyos-mcp

## F61: API requests no longer follow redirects

Code change: `src/client/http.ts` sends every Heliyos API request with `redirect: "error"` (uploads to
presigned URLs already did). A redirect now fails the tool call with a `NETWORK` error that says the
server answered with a redirect. Tests: `tests/client.test.ts`.

Manual steps (an admin, not CI):

1. Check that the production API answers without redirects on the paths the MCP server calls, so the
   change does not break users whose `HELIYOS_BASE_URL` carries a trailing path or http scheme:

   ```bash
   curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://api-prod.heliyos.ai/v1/platform/organization
   ```

   Expected: `401` (no key) with an empty redirect URL. A `30x` here means the API or ALB redirects and
   must be fixed there first.
2. Release: bump the version with the repo's set-version flow (patch), move the CHANGELOG
   `[Unreleased]` entries under the new version, then `npm publish` (runs `prepublishOnly`: check, build,
   tests). Publishing is an admin action and is not done by the remediation branch.
3. Verify after publish: `npx -y @heliyos/heliyos-mcp@<new version> --version`, then run one read tool
   (for example `heliyos_organization_get`) from an MCP client against production.

Rollback: publish the previous version's tarball as a new patch (`npm deprecate` the bad version);
the change is one line in `src/client/http.ts`.
