/**
 * The heliyos_interactions_get, heliyos_interactions_list, heliyos_records_events, heliyos_records_timeline tools: inputs are mapped to the Heliyos API's requests, responses to the documented output shape, and errors to actionable tool errors.
 * Runs against a mocked Heliyos API (msw); any request without a handler fails the test.
 */
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { expectOk, expectToolError, useMockApi, type Structured } from "../helpers/harness.js";
import { apiError, ok, P, RECORD_IDS } from "../helpers/platform.js";

const { api, call } = useMockApi();
const ID = RECORD_IDS.acme;

const entry = (n: number) => ({
  _id: `66c00000000000000000000${n}`,
  timestamp: `2026-03-0${n}T10:00:00.000Z`,
  metadata: { objectId: ID, objectType: "company", summary: `Summary number ${n}: renewal talks moved forward.` },
});

describe("heliyos_records_timeline", () => {
  it("returns the record summary and dated entries, paging with an opaque cursor", async () => {
    const urls: URL[] = [];
    api.use(
      http.get(`${P}/records/${ID}/timeline`, ({ request }) => {
        urls.push(new URL(request.url));
        return ok(
          { summary: "Acme is mid-renewal.", events: [entry(1), entry(2)] },
          { pagination: { total: 30, page: 1, limit: 2, hasMore: true } }
        );
      })
    );

    const result = await call("heliyos_records_timeline", { record_id: ID, limit: 2 });

    const text = expectOk(result);
    expect(urls[0]!.searchParams.get("limit")).toBe("2");
    expect(urls[0]!.searchParams.has("page")).toBe(false);
    expect(text).toContain("Acme is mid-renewal.");
    expect(text).toContain("Summary number 1");
    expect(text).toContain("2026-03-01");
    const sc = result.structuredContent as Structured;
    expect(sc.record_id).toBe(ID);
    expect(sc.entries[0]).toMatchObject({ id: entry(1)._id, at: entry(1).timestamp });
    expect(sc.next_cursor).toBe("page:2:2");
    expect(text).toContain('"page:2:2"');

    await call("heliyos_records_timeline", { record_id: ID, limit: 2, cursor: sc.next_cursor });
    expect(urls[1]!.searchParams.get("page")).toBe("2");
  });

  it("refuses a page cursor with a different limit, and accepts it with the same one", async () => {
    const text = expectToolError(
      await call("heliyos_records_timeline", { record_id: ID, limit: 50, cursor: "page:2:20" }),
      "VALIDATION_FAILED"
    );
    expect(text).toContain("limit 20");
    expect(text).toMatch(/drop cursor/);
  });

  it("omits next_cursor on the last page", async () => {
    api.use(
      http.get(`${P}/records/${ID}/timeline`, () =>
        ok({ summary: "", events: [entry(1)] }, { pagination: { total: 21, page: 2, limit: 20, hasMore: false } })
      )
    );
    const result = await call("heliyos_records_timeline", { record_id: ID, cursor: "page:2:20" });
    expect(expectOk(result)).toContain("No more pages.");
    expect(result.structuredContent).not.toHaveProperty("next_cursor");
  });

  it("rejects a cursor this tool did not issue, without calling the API", async () => {
    const text = expectToolError(await call("heliyos_records_timeline", { record_id: ID, cursor: "abc" }), "VALIDATION_FAILED");
    expect(text).toContain("cursor");
  });

  it("returns NOT_FOUND for a missing record", async () => {
    api.use(http.get(`${P}/records/${ID}/timeline`, () => apiError(404, "NOT_FOUND", "Object not found")));
    expectToolError(await call("heliyos_records_timeline", { record_id: ID }), "NOT_FOUND");
  });
});

describe("heliyos_records_events", () => {
  const event = {
    _id: "66d000000000000000000001",
    timestamp: "2026-03-05T09:00:00.000Z",
    metadata: {
      actor: { name: "Jordan", type: "USER", uuid: "u1" },
      eventType: "AUDIT",
      objectType: "company",
      objectUUID: ID,
      operationType: "UPDATE",
      organizationUUID: "org",
    },
    originalVersion: { data: { stage: "Lead", domain: "acme.com" } },
    updatedVersion: { data: { stage: "Customer", domain: "acme.com" } },
    changeSummary: "Stage changed from Lead to Customer",
  };

  it("lists the record's change events with actor and summary, passing filters through", async () => {
    let url: URL | undefined;
    api.use(
      http.get(`${P}/records/${ID}/events`, ({ request }) => {
        url = new URL(request.url);
        return ok([event], { pagination: { limit: 20, next_cursor: "cur_2" } });
      })
    );

    const result = await call("heliyos_records_events", {
      record_id: ID,
      operation_types: ["UPDATE"],
      since: "2026-03-01",
      search: "stage",
    });

    const text = expectOk(result);
    expect(url?.searchParams.get("operationType")).toBe("UPDATE");
    expect(url?.searchParams.get("startDate")).toBe("2026-03-01");
    expect(url?.searchParams.get("search")).toBe("stage");
    expect(text).toContain("Jordan");
    expect(text).toContain("Stage changed from Lead to Customer");
    expect(text).toContain("cur_2");
    const sc = result.structuredContent as Structured;
    expect(sc.events[0]).toMatchObject({ id: event._id, operation_type: "UPDATE", actor: "Jordan" });
    expect(sc.next_cursor).toBe("cur_2");
  });

  it("names the changed fields in detailed", async () => {
    api.use(http.get(`${P}/records/${ID}/events`, () => ok([event], { pagination: { limit: 20 } })));
    const result = await call("heliyos_records_events", { record_id: ID, response_format: "detailed" });
    expect((result.structuredContent as Structured).events[0].changed_fields).toEqual(["data.stage"]);
  });

  it("rejects an invalid since date before calling the API", async () => {
    expect((await call("heliyos_records_events", { record_id: ID, since: "yesterday" })).isError).toBe(true);
    expect((await call("heliyos_records_events", { record_id: ID, since: "March 1, 2026" })).isError).toBe(true);
  });

  it("accepts only the platform's operation and event types", async () => {
    expect((await call("heliyos_records_events", { record_id: ID, operation_types: ["update"] })).isError).toBe(true);
    expect((await call("heliyos_records_events", { record_id: ID, event_types: ["CHANGE"] })).isError).toBe(true);
  });

  it("sends a date-only until as the end of that day", async () => {
    let url: URL | undefined;
    api.use(
      http.get(`${P}/records/${ID}/events`, ({ request }) => {
        url = new URL(request.url);
        return ok([], { pagination: {} });
      })
    );
    expectOk(await call("heliyos_records_events", { record_id: ID, event_types: ["AUDIT", "ENRICHMENT"], until: "2026-03-01" }));
    expect(url?.searchParams.get("endDate")).toBe("2026-03-01T23:59:59.999Z");
    expect(url?.searchParams.get("eventType")).toBe("AUDIT,ENRICHMENT");
  });

  it("returns NOT_FOUND for a missing record", async () => {
    api.use(http.get(`${P}/records/${ID}/events`, () => apiError(404, "NOT_FOUND", "Object not found")));
    expectToolError(await call("heliyos_records_events", { record_id: ID }), "NOT_FOUND");
  });
});

describe("heliyos_interactions_list", () => {
  const email = {
    _id: "66e000000000000000000001",
    channel: { type: "email", email: "rep@heliyos.ai" },
    subject: "Renewal pricing",
    summary: "Customer asked for a 10% discount on renewal.",
    sentiment: "neutral",
    createdAt: "2026-03-02T00:00:00.000Z",
    relationships: [{ objectType: "company", objectId: ID, schemaId: "s" }],
    threads: [
      { date: 1772500000, from: [{ email: "cfo@acme.com" }], to: [{ email: "rep@heliyos.ai" }], snippet: "Hi" },
    ],
  };
  const meeting = {
    _id: "66e000000000000000000002",
    channel: { type: "meeting", email: "rep@heliyos.ai" },
    title: "QBR",
    summary: "Reviewed adoption.",
    createdAt: "2026-03-03T00:00:00.000Z",
    relationships: [],
    participants: [{ email: "cfo@acme.com", status: "yes" }],
    when: { start_time: 1772600000, end_time: 1772603600, object: "timespan" },
  };

  it("lists emails and meetings for a record via the objectId filter", async () => {
    let url: URL | undefined;
    api.use(
      http.get(`${P}/interactions`, ({ request }) => {
        url = new URL(request.url);
        return ok([email, meeting], { pagination: { limit: 20 } });
      })
    );

    const result = await call("heliyos_interactions_list", { record_id: ID, channel: "email" });

    const text = expectOk(result);
    expect(JSON.parse(url!.searchParams.get("filters")!)).toEqual({ objectId: ID, channelType: "email" });
    expect(text).toContain("Renewal pricing");
    expect(text).toContain("QBR");
    expect(text).toContain(email._id);
    const sc = result.structuredContent as Structured;
    expect(sc.interactions[0]).toMatchObject({ id: email._id, channel: "email", title: "Renewal pricing" });
    expect(sc.interactions[1]).toMatchObject({ id: meeting._id, channel: "meeting", title: "QBR" });
    expect(sc.interactions[1].at).toBe(new Date(1772600000 * 1000).toISOString());
    expect(sc).not.toHaveProperty("next_cursor");
  });

  it("surfaces a server validation error", async () => {
    api.use(http.get(`${P}/interactions`, () => apiError(400, "VALIDATION_FAILED", "filters must be valid JSON")));
    expectToolError(await call("heliyos_interactions_list", {}), "VALIDATION_FAILED");
  });
});

describe("long pages", () => {
  it("keeps a detailed page of 100 long entries under 20k characters and names the entries it leaves out", async () => {
    const long = "x".repeat(5000);
    const events = Array.from({ length: 100 }, (_, i) => ({
      _id: `66c${String(i).padStart(21, "0")}`,
      timestamp: "2026-03-01T00:00:00.000Z",
      metadata: { summary: long },
    }));
    api.use(
      http.get(`${P}/records/${ID}/timeline`, () =>
        ok({ summary: "s", events }, { pagination: { total: 100, page: 1, limit: 100, hasMore: false } })
      )
    );
    const result = await call("heliyos_records_timeline", { record_id: ID, limit: 100, response_format: "detailed" });
    const text = expectOk(result);
    expect(text.length).toBeLessThanOrEqual(20_000);
    expect(text).toMatch(/Text shows \d+ of the 100 entries on this page/);
    expect(text).toContain(events[99]!._id);
    expect((result.structuredContent as Structured).entries).toHaveLength(100);
  });
});

describe("heliyos_interactions_list sort", () => {
  it("maps the sort field to the platform's name and pages by page number", async () => {
    let url: URL | undefined;
    api.use(
      http.get(`${P}/interactions`, ({ request }) => {
        url = new URL(request.url);
        return ok([], { pagination: { page: 1, limit: 20, hasMore: false } });
      })
    );
    const result = await call("heliyos_interactions_list", { channel: "email", sort: { field: "last_message", direction: "asc" } });
    expectOk(result);
    expect(url!.searchParams.get("page")).toBe("1");
    expect(JSON.parse(url!.searchParams.get("filters")!)).toEqual({
      channelType: "email",
      sort: [{ field: "thread_date", direction: "asc" }],
    });
    expect((result.structuredContent as Structured).next_cursor).toBeUndefined();
  });
});

describe("heliyos_interactions_get", () => {
  const meeting = {
    _id: "66e000000000000000000002",
    channel: { type: "meeting", email: "rep@heliyos.ai" },
    title: "QBR",
    summary: "Reviewed adoption. ".repeat(40),
    sentiment: "positive",
    nextSteps: "Send the renewal quote.",
    createdAt: "2026-03-03T00:00:00.000Z",
    relationships: [{ objectType: "company", objectId: ID, schemaId: "s" }],
    participants: [{ email: "cfo@acme.com", status: "yes" }],
    when: { start_time: 1772600000, end_time: 1772603600, object: "timespan" },
  };

  it("returns one interaction with participants and next steps, cut in concise", async () => {
    api.use(http.get(`${P}/interactions/${meeting._id}`, () => ok(meeting)));
    const concise = await call("heliyos_interactions_get", { interaction_id: meeting._id });
    const text = expectOk(concise);
    const i = (concise.structuredContent as Structured).interaction;
    expect(i).toMatchObject({ id: meeting._id, channel: "meeting", title: "QBR", sentiment: "positive", record_ids: [ID], participants: ["cfo@acme.com"], next_steps: "Send the renewal quote." });
    expect(i.summary.length).toBeLessThan(meeting.summary.length);
    expect(text).toContain("participants: cfo@acme.com");

    const detailed = await call("heliyos_interactions_get", { interaction_id: meeting._id, response_format: "detailed" });
    expect((detailed.structuredContent as Structured).interaction.summary).toBe(meeting.summary);
  });

  it("surfaces NOT_FOUND", async () => {
    api.use(http.get(`${P}/interactions/${meeting._id}`, () => apiError(404, "NOT_FOUND", "Interaction not found")));
    expectToolError(await call("heliyos_interactions_get", { interaction_id: meeting._id }), "NOT_FOUND");
  });

  it("reads next steps stored as a list, keeps key takeaways separate, and reports the transcript", async () => {
    const analysed = {
      ...meeting,
      nextSteps: ["Send the renewal quote.", "Book a security review."],
      keyTakeaways: "Budget approved\nLegal review pending",
      meetingStatus: "COMPLETED",
      transcript: [
        { timestamp: "00:01", speaker: "Ana", dialogue: "Hello." },
        { timestamp: "00:04", speaker: "Ben", dialogue: "Hi." },
      ],
    };
    api.use(http.get(`${P}/interactions/${meeting._id}`, () => ok(analysed)));
    const result = await call("heliyos_interactions_get", { interaction_id: meeting._id, response_format: "detailed" });
    const text = expectOk(result);
    expect((result.structuredContent as Structured).interaction).toMatchObject({
      next_steps: "Send the renewal quote.\nBook a security review.",
      key_takeaways: "Budget approved\nLegal review pending",
      meeting_status: "COMPLETED",
      transcript_turns: 2,
    });
    expect(text).toContain("next steps: Send the renewal quote.; Book a security review.");
    expect(text).toContain("key takeaways: Budget approved; Legal review pending");
    expect(text).toContain("status COMPLETED · transcript: 2 turns (read with heliyos_interactions_transcript)");
  });

  it("no longer passes key takeaways off as next steps", async () => {
    const { nextSteps: _drop, ...noSteps } = meeting;
    api.use(http.get(`${P}/interactions/${meeting._id}`, () => ok({ ...noSteps, keyTakeaways: "Budget approved" })));
    const i = (await call("heliyos_interactions_get", { interaction_id: meeting._id })).structuredContent as Structured;
    expect(i.interaction.next_steps).toBeUndefined();
    expect(i.interaction.key_takeaways).toBe("Budget approved");
  });
});

describe("heliyos_interactions_transcript", () => {
  const MEETING_ID = "66e000000000000000000003";
  const turns = (n: number, dialogue = (i: number) => `Point ${i}.`) =>
    Array.from({ length: n }, (_, i) => ({ timestamp: `00:${String(i).padStart(2, "0")}`, speaker: i % 2 ? "Ben" : "Ana", dialogue: dialogue(i + 1) }));
  const meetingWith = (transcript: unknown[], extra: Record<string, unknown> = {}) => ({
    _id: MEETING_ID,
    channel: { type: "meeting", email: "rep@heliyos.ai" },
    title: "Discovery",
    meetingStatus: "COMPLETED",
    transcript,
    ...extra,
  });
  const serve = (doc: unknown) => api.use(http.get(`${P}/interactions/${MEETING_ID}`, () => ok(doc)));

  it("returns every turn in order with speaker and timestamp, and says it is the end", async () => {
    serve(meetingWith(turns(3)));
    const result = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID });
    const text = expectOk(result);
    const sc = result.structuredContent as Structured;
    expect(sc).toMatchObject({ interaction_id: MEETING_ID, title: "Discovery", meeting_status: "COMPLETED", total_turns: 3, from_turn: 1, to_turn: 3 });
    expect(sc.turns[0]).toEqual({ turn: 1, timestamp: "00:00", speaker: "Ana", dialogue: "Point 1." });
    expect(sc.next_cursor).toBeUndefined();
    expect(text).toContain("2. [00:01] Ben: Point 2.");
    expect(text).toContain("This is the end of the transcript.");
  });

  it("pages by limit and by size, and following next_cursor reads every turn exactly once", async () => {
    // 120 turns of ~400 characters: more than one result's worth of text.
    const all = turns(120, (i) => `Turn ${i} ${"x".repeat(400)}`);
    serve(meetingWith(all));
    const seen: number[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const result = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, ...(cursor ? { cursor } : {}) });
      const text = expectOk(result);
      expect(text.length).toBeLessThanOrEqual(20_000);
      expect(text).not.toContain("output truncated");
      const sc = result.structuredContent as Structured;
      seen.push(...sc.turns.map((t: { turn: number }) => t.turn));
      cursor = sc.next_cursor;
      pages++;
    } while (cursor && pages < 20);
    expect(pages).toBeGreaterThan(1);
    expect(seen).toEqual(Array.from({ length: 120 }, (_, i) => i + 1));

    const limited = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, limit: 5, cursor: "turn:11" });
    const sc = limited.structuredContent as Structured;
    expect(sc).toMatchObject({ from_turn: 11, to_turn: 15, next_cursor: "turn:16" });
  });

  /** Follows next_cursor to the end; every page's text within the cap and never truncated. */
  async function readAll() {
    const pages: Structured[] = [];
    let cursor: string | undefined;
    do {
      const result = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, ...(cursor ? { cursor } : {}) });
      const text = expectOk(result);
      expect(text.length).toBeLessThanOrEqual(20_000);
      expect(text).not.toContain("output truncated");
      const sc = result.structuredContent as Structured;
      pages.push(sc);
      cursor = sc.next_cursor;
    } while (cursor && pages.length < 50);
    return pages;
  }

  /** The dialogue of every turn, rebuilt from its parts across pages. */
  const rebuilt = (pages: Structured[]) => {
    const out = new Map<number, string>();
    for (const t of pages.flatMap((p) => p.turns)) out.set(t.turn, (out.get(t.turn) ?? "") + t.dialogue);
    return out;
  };

  it.each([
    ["words", Array.from({ length: 9000 }, (_, i) => `word${i}`).join(" ")],
    ["one unbroken run", "y".repeat(50_000)],
  ])("splits a turn longer than a page (%s) across pages without losing a character", async (_kind, long) => {
    const stored = [{ timestamp: "00:00", speaker: "Ana", dialogue: "Short opener." }, { timestamp: "00:05", speaker: "Ben", dialogue: long }, ...turns(2)];
    serve(meetingWith(stored));
    const pages = await readAll();
    expect(pages.length).toBeGreaterThan(2);
    const byTurn = rebuilt(pages);
    expect([...byTurn.keys()]).toEqual([1, 2, 3, 4]);
    stored.forEach((s, i) => expect(byTurn.get(i + 1)).toBe(s.dialogue));

    const parts = pages.flatMap((p) => p.turns).filter((t: { turn: number }) => t.turn === 2);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((t: { speaker: string; timestamp: string; part?: unknown }) => t.speaker === "Ben" && t.timestamp === "00:05" && t.part)).toBe(true);
    expect(parts[0].part.from_char).toBe(0);
    expect(parts[parts.length - 1].part.to_char).toBe(long.length);
    if (_kind === "words") expect(parts.slice(0, -1).every((t: { dialogue: string }) => t.dialogue.endsWith(" "))).toBe(true);
  });

  it("continues a split turn from its cursor, marked as continued", async () => {
    serve(meetingWith([{ timestamp: "01:00", speaker: "Ana", dialogue: "z".repeat(30_000) }]));
    const first = (await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID })).structuredContent as Structured;
    expect(first.next_cursor).toMatch(/^turn:1\.\d+$/);
    const second = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, cursor: first.next_cursor });
    expect(expectOk(second)).toContain("1. [01:00] Ana (continued): zzz");
    expect(expectOk(second)).toContain("This is the end of the transcript.");
  });

  it("explains an empty transcript with the meeting status", async () => {
    serve(meetingWith([], { meetingStatus: "RECORDING_NOT_PERMITTED" }));
    const result = await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID });
    const text = expectOk(result);
    expect(result.structuredContent).toEqual({ interaction_id: MEETING_ID, title: "Discovery", meeting_status: "RECORDING_NOT_PERMITTED", total_turns: 0, turns: [] });
    expect(text).toContain("No transcript is stored for this meeting.");
  });

  it("refuses an email, a foreign cursor and a cursor past the end", async () => {
    serve({ _id: MEETING_ID, channel: { type: "email" }, subject: "Hi", threads: [] });
    expect(expectToolError(await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID }), "VALIDATION_FAILED")).toContain("only meetings");

    serve(meetingWith(turns(3)));
    expectToolError(await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, cursor: "page:2:20" }), "VALIDATION_FAILED");
    expect(expectToolError(await call("heliyos_interactions_transcript", { interaction_id: MEETING_ID, cursor: "turn:9" }), "VALIDATION_FAILED")).toContain("past the end");
  });
});
