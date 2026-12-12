/**
 * The worker catalogs against the shapes the Heliyos API really serves after the vendor-neutral
 * rename, not the simplified fixtures of tests/helpers/platform.ts.
 *
 * Producers (heliyos-platform-mvc src/core/v1/agent/services/agent.ts):
 * - GET /workers/triggers: toPublicTrigger copies TRIGGER_CATALOG_FIELDS (name, kind, label,
 *   description, source, provider, objectType, selectsAttributes, ...), sets `provider` from the
 *   source (mailbox, hubspot, typeform) and adds `integration: {title, iconSrc, connected}` for an
 *   external provider.
 * - GET /workers/tools: toPublicTool copies agent-mvc's registry catalog() keys (name, description,
 *   risk, input, output, source, action_id, review_type, common, provider, display_name, label,
 *   is_internal, is_hidden) and adds the same `integration` object for an external provider.
 * Trigger sources and tool providers are the neutral values: mailbox, meetings, connector;
 * mailbox, google-drive, onedrive, hubspot, web, web-research.
 */
import { describe, expect, it } from "vitest";
import type { Envelope, HeliyosClient, RequestFn } from "../src/client/http.js";
import { loadTriggerCatalog, loadWorkerToolCatalog, splitToolNames } from "../src/tools/catalogs.js";

const ACTION_ID = "64b7f0c2a1b2c3d4e5f60111";
const DRIVE_ACTION_ID = "64b7f0c2a1b2c3d4e5f60222";

/** A client whose GETs answer from `routes` (path -> data); any other call fails the test. */
function stubClient(routes: Record<string, unknown>): HeliyosClient {
  const get: RequestFn = async (path) => {
    if (!(path in routes)) throw new Error(`unexpected GET ${path}`);
    return { meta: { message: "ok" }, data: routes[path] } satisfies Envelope;
  };
  const refuse: RequestFn = async (path) => {
    throw new Error(`unexpected write ${path}`);
  };
  return { get, post: refuse, put: refuse, patch: refuse, delete: refuse, putPresigned: async () => {} };
}

const gmail = { title: "Gmail", iconSrc: "https://img.test/gmail.png", connected: true };

/** GET /v1/platform/workers/triggers as toPublicTrigger answers it. */
const triggers = {
  triggers: [
    { _id: "t1", organizationId: null, name: "task.created", kind: "event", source: "platform", objectType: "task", label: "Task created", isActive: true },
    {
      _id: "t2",
      organizationId: null,
      name: "email.received",
      kind: "event",
      source: "mailbox",
      provider: "mailbox",
      objectType: "interaction",
      label: "Email received",
      integration: gmail,
    },
    { _id: "t3", organizationId: null, name: "meeting.completed", kind: "event", source: "meetings", objectType: "interaction", label: "Meeting completed" },
    {
      _id: "t4",
      organizationId: "64b7f0c2a1b2c3d4e5f60999",
      name: "hubspot.deal.updated",
      kind: "event",
      source: "connector",
      provider: "hubspot",
      objectType: "deals",
      integration: { title: "HubSpot", connected: false },
    },
    { _id: "t5", organizationId: null, name: "company.attribute_updated", kind: "event", source: "platform", objectType: "company", selectsAttributes: true },
    { _id: "t6", organizationId: null, name: "schedule", kind: "schedule", label: "On a schedule" },
  ],
};

/** GET /v1/platform/workers/tools as toPublicTool answers it. */
const tools = {
  tools: [
    { name: "search_records", description: "Find records.", risk: "read", source: "builtin", action_id: null, common: true, provider: null, label: "Search records", is_internal: true, is_hidden: false },
    { name: "web_search", description: "Search the web.", risk: "read", source: "builtin", action_id: null, provider: "web", display_name: "Web search", label: "Web search", is_internal: true, is_hidden: false },
    { name: "generate_final_response", description: "Plumbing.", risk: "read", source: "builtin", is_internal: true, is_hidden: true },
    {
      name: "send_email",
      description: "Send an email from the connected mailbox.",
      risk: "communicate",
      source: "action",
      action_id: ACTION_ID,
      provider: "mailbox",
      display_name: "Send email",
      label: "Send email",
      is_internal: false,
      is_hidden: false,
      integration: gmail,
    },
    {
      name: "drive_upload",
      description: "Upload a file to Google Drive.",
      risk: "external",
      source: "action",
      action_id: DRIVE_ACTION_ID,
      provider: "google-drive",
      display_name: "Upload to Drive",
      is_internal: false,
      is_hidden: false,
      integration: { title: "Google Drive", connected: false },
    },
  ],
};

const client = () =>
  stubClient({ "/v1/platform/workers/triggers": triggers, "/v1/platform/workers/tools": tools });

describe("trigger catalog contract (GET /workers/triggers)", () => {
  it("keeps the neutral source, the object type, the kind and selects_attributes", async () => {
    const catalog = await loadTriggerCatalog(client());
    expect(catalog.map((t) => t.name)).toEqual(triggers.triggers.map((t) => t.name));
    expect(catalog.find((t) => t.name === "email.received")).toMatchObject({ kind: "event", source: "mailbox", object_type: "interaction" });
    expect(catalog.find((t) => t.name === "meeting.completed")?.source).toBe("meetings");
    expect(catalog.find((t) => t.name === "hubspot.deal.updated")).toMatchObject({ source: "connector", object_type: "deals" });
    expect(catalog.find((t) => t.name === "company.attribute_updated")?.selects_attributes).toBe(true);
    expect(catalog.find((t) => t.name === "schedule")).toMatchObject({ kind: "schedule" });
  });

  it("names the connected app that delivers a trigger (integration: the app's title)", async () => {
    const catalog = await loadTriggerCatalog(client());
    const email = catalog.find((t) => t.name === "email.received");
    expect(email?.integration).toBe(gmail.title);
    expect(catalog.find((t) => t.name === "schedule")).not.toHaveProperty("integration");
  });
});

describe("worker tool catalog contract (GET /workers/tools)", () => {
  it("keeps the neutral provider, the source, the label and the action id; hides plumbing", async () => {
    const catalog = await loadWorkerToolCatalog(client());
    expect(catalog.map((t) => t.name)).toEqual(["search_records", "web_search", "send_email", "drive_upload"]);
    expect(catalog.find((t) => t.name === "search_records")).not.toHaveProperty("provider");
    expect(catalog.find((t) => t.name === "web_search")).toMatchObject({ source: "builtin", provider: "web", label: "Web search" });
    expect(catalog.find((t) => t.name === "send_email")).toMatchObject({
      source: "action",
      provider: "mailbox",
      action_id: ACTION_ID,
      label: "Send email",
      risk: "communicate",
    });
    // label falls back to display_name when the entry has no label.
    expect(catalog.find((t) => t.name === "drive_upload")).toMatchObject({ provider: "google-drive", label: "Upload to Drive" });
  });

  it("splits chosen names into built-in tool names and action ids", async () => {
    const split = await splitToolNames(client(), ["search_records", "send_email", "drive_upload", "web_search"]);
    expect(split).toEqual({ toolNames: ["search_records", "web_search"], actionIds: [ACTION_ID, DRIVE_ACTION_ID] });
  });
});
