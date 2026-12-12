/**
 * Nothing the server exposes names a data or infrastructure supplier: tool names, descriptions
 * and schemas (tools/list), prompts and resource templates, the bundled OpenAPI documents and
 * the generated client. Tools forward what the Heliyos API returns, and the API is already
 * neutral. Only the integration fields the API keeps by owner decision (ALLOWED_VENDOR_FIELDS)
 * may match the deny-list.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { closeAll, connect } from "./helpers/mcp.js";

// The deny-list, kept in sync with the Heliyos API's own vendor guard. `(?<![a-z0-9])` /
// `(?![a-z0-9])` rather than `\b`: an underscore is a word character, so `\b` would miss
// identifiers such as `recall_webhook` or `e2b_sandbox`.
const VENDOR_PATTERN = new RegExp(
  [
    /litellm|vertex(?:_ai)?|gemini|openai|anthropic|deepseek|fireworks(?:_ai)?|\bgpt-\d|\bclaude-(?:\d|opus|sonnet|haiku)|\bglm-\d|\bkimi-k\d|\bqwen\d|\bz\.ai\b|\bzai\/|aiplatform\.googleapis|generativelanguage\.googleapis/,
    /recall[\s._-]?ai(?![a-z0-9])|(?<![a-z0-9])recall(?=[\s._-]?(?:bot|api|webhook))/,
    /nylas|unipile|\/v3\/grants\//,
    /parallel(?:[\s._-]?ai\b|[\s_-]?(?:run|task|monitor|find[_-]?all|webhook|processor|api\b|client)|(?=findall|runid|monitorid))|find[_-]?all|(?<![a-z0-9])exa(?:[\s._-]?ai)?(?![a-z0-9])|enrich[\s._-]?so|bright[\s_-]?data|crunchbase|diffbot|linkup|perplexity|serp[\s_-]?api|serper|thecompaniesapi|spider\.cloud/,
    /creem/,
    /composio/,
    /(?<![a-z0-9])e2b(?![a-z0-9])|pusher|langfuse/,
  ]
    .map((rx) => rx.source)
    .join("|"),
  "i"
);

/** The integration fields the Heliyos API keeps by owner decision; stripped before matching. */
const ALLOWED_VENDOR_FIELDS = ["composioConnectionId", "composioTriggerId"];

const allowed = new RegExp(ALLOWED_VENDOR_FIELDS.join("|"), "g");

/** Every deny-list match in `text` once the allowed integration field names are removed. */
function vendorHits(text: string): string[] {
  const global = new RegExp(VENDOR_PATTERN.source, "gi");
  return [...text.replace(allowed, "").matchAll(global)].map((m) => m[0]);
}

describe("the vendor deny-list", () => {
  it("matches supplier names, camelCase identifiers and model ids, but not ordinary words", () => {
    for (const text of ["Nylas 500", "recall_webhook", "parallelMonitorId", "findall", "Composio", "litellm.APIError", "gpt-4o", "e2b sandbox", "Pusher", "Exa search"]) {
      expect(VENDOR_PATTERN.test(text), text).toBe(true);
    }
    for (const text of ["mailbox", "meetings", "connector", "run in parallel", "recall the meeting", "example", "exactly"]) {
      expect(VENDOR_PATTERN.test(text), text).toBe(false);
    }
    expect(vendorHits('"composioConnectionId": "x", "composioTriggerId": "y"')).toEqual([]);
  });
});

describe("the bundled OpenAPI documents and the generated client", () => {
  // Repo-relative paths, used as the test names and resolved from the repo root.
  for (const file of ["src/client/openapi/platform.json", "src/client/openapi/auth.json", "src/client/generated.ts"]) {
    it(`${file} names no supplier`, () => {
      const lines = readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), "utf8").split("\n");
      const hits = lines.flatMap((line, i) => vendorHits(line).map((hit) => `${i + 1}: ${hit}`));
      expect(hits).toEqual([]);
    });
  }
});

describe("tools/list, prompts and resource templates", () => {
  afterEach(closeAll);
  const unused = async () => {
    throw new Error("unexpected call");
  };

  for (const experimental of [false, true]) {
    it(`name no supplier in any tool name, description or schema${experimental ? " (experimental)" : ""}`, async () => {
      const client = await connect({ get: unused, post: unused, put: unused, patch: unused, delete: unused, putPresigned: unused }, { experimental });
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThan(0);
      const hits = tools.flatMap((t) =>
        vendorHits(JSON.stringify({ name: t.name, title: t.title, description: t.description, input: t.inputSchema, output: t.outputSchema })).map(
          (hit) => `${t.name}: ${hit}`
        )
      );
      expect(hits).toEqual([]);

      const { prompts } = await client.listPrompts();
      const { resourceTemplates } = await client.listResourceTemplates();
      expect(vendorHits(JSON.stringify({ prompts, resourceTemplates }))).toEqual([]);
    });
  }
});
