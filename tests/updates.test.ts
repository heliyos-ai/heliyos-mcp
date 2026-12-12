/**
 * The update notice: version comparison, the once-a-day registry check with its
 * cache, failure handling, and the notice riding once on the first tool result.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHECK_INTERVAL_MS,
  isNewer,
  latestNewerVersion,
  noticeFor,
  REGISTRY_LATEST_URL,
  setUpdateNoticeForTest,
  takeUpdateNotice,
} from "../src/updates.js";
import { expectOk, useMockApi } from "./helpers/harness.js";
import { ok, P } from "./helpers/platform.js";

const dirs: string[] = [];
const cacheFile = () => {
  const dir = mkdtempSync(join(tmpdir(), "heliyos-mcp-updates-"));
  dirs.push(dir);
  return join(dir, "nested", "update-check.json");
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  setUpdateNoticeForTest(undefined);
});

const registry = (version: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify({ version }), { status })) as unknown as typeof fetch;

describe("isNewer", () => {
  it("compares stable releases numerically", () => {
    expect(isNewer("1.0.6", "1.0.5")).toBe(true);
    expect(isNewer("1.10.0", "1.9.9")).toBe(true);
    expect(isNewer("2.0.0", "1.99.99")).toBe(true);
    expect(isNewer("1.0.5", "1.0.5")).toBe(false);
    expect(isNewer("1.0.4", "1.0.5")).toBe(false);
  });

  it("never offers a pre-release or a malformed version", () => {
    expect(isNewer("1.1.0-beta.1", "1.0.5")).toBe(false);
    expect(isNewer("latest", "1.0.5")).toBe(false);
    expect(isNewer("1.1.0", "1.1.0-beta.1")).toBe(false);
  });
});

describe("latestNewerVersion", () => {
  it("asks the public registry, without credentials or redirects, and caches the answer", async () => {
    const file = cacheFile();
    const fetchImpl = registry("1.0.7");
    expect(await latestNewerVersion({ current: "1.0.6", fetchImpl, cacheFile: file, now: () => 1000 })).toBe("1.0.7");
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(url).toBe(REGISTRY_LATEST_URL);
    expect(init.redirect).toBe("error");
    expect(Object.keys(init.headers)).toEqual(["Accept", "User-Agent"]);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ checkedAt: 1000, latest: "1.0.7" });
  });

  it("reuses the cache for 24 hours, then asks again", async () => {
    const file = cacheFile();
    await latestNewerVersion({ current: "1.0.6", fetchImpl: registry("1.0.6"), cacheFile: file, now: () => 0 });

    const quiet = registry("9.9.9");
    expect(await latestNewerVersion({ current: "1.0.6", fetchImpl: quiet, cacheFile: file, now: () => CHECK_INTERVAL_MS - 1 })).toBeUndefined();
    expect(quiet).not.toHaveBeenCalled();

    const again = registry("1.0.8");
    expect(await latestNewerVersion({ current: "1.0.6", fetchImpl: again, cacheFile: file, now: () => CHECK_INTERVAL_MS })).toBe("1.0.8");
    expect(again).toHaveBeenCalledOnce();
  });

  it("gives no notice, and never throws, when the registry fails or answers oddly", async () => {
    const failing = [
      vi.fn(async () => {
        throw new Error("offline");
      }),
      registry("1.0.9", 500),
      registry(42),
      vi.fn(async () => new Response("not json")),
    ] as unknown as Array<typeof fetch>;
    for (const fetchImpl of failing) {
      await expect(latestNewerVersion({ current: "1.0.6", fetchImpl, cacheFile: cacheFile() })).resolves.toBeUndefined();
    }
  });

  it("ignores a corrupt cache file and asks the registry", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "heliyos-mcp-updates-")), "update-check.json");
    dirs.push(file.replace(/\/update-check\.json$/, ""));
    writeFileSync(file, "{not json");
    expect(await latestNewerVersion({ current: "1.0.6", fetchImpl: registry("1.1.0"), cacheFile: file })).toBe("1.1.0");
  });
});

describe("the notice in tool results", () => {
  const { api, call } = useMockApi();
  const ID = "66e000000000000000000009";

  it("rides once on the first successful result, then never again", async () => {
    api.use(http.get(`${P}/interactions/${ID}`, () => ok({ _id: ID, channel: { type: "meeting" }, title: "Sync", transcript: [] })));
    setUpdateNoticeForTest(noticeFor("1.0.7", "1.0.6"));

    const first = expectOk(await call("heliyos_interactions_transcript", { interaction_id: ID }));
    expect(first).toContain("Update available: Heliyos MCP 1.0.7 is published; this session runs 1.0.6.");
    expect(first).toContain("npx -y @heliyos/heliyos-mcp@latest");
    expect(first).toContain("https://docs.heliyos.ai/changelog");

    const second = expectOk(await call("heliyos_interactions_transcript", { interaction_id: ID }));
    expect(second).not.toContain("Update available");
    expect(takeUpdateNotice()).toBeUndefined();
  });
});
