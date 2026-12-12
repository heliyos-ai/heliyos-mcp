/**
 * Update notice: tells the agent, once per session, that a newer
 * @heliyos/heliyos-mcp is published, the way npm, gh and other CLIs do.
 *
 * - At most one registry request a day: the answer is cached in the user's
 *   cache folder and reused for 24 hours.
 * - The request goes to the public npm registry only. It carries no API key,
 *   no workspace data and nothing about the user, and follows no redirect.
 * - It never delays or fails a tool: it runs in the background with a short
 *   timeout, and any error means "no notice".
 * - Off with HELIYOS_MCP_UPDATE_CHECK=0 (see config.ts), and in CI.
 *
 * The notice is appended once, to the first successful tool result of the
 * session (define.ts), so whatever client runs the server shows it to the agent.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** Where the published version is read from. */
export const REGISTRY_LATEST_URL = "https://registry.npmjs.org/@heliyos%2Fheliyos-mcp/latest";
/** Where users read what changed. */
export const CHANGELOG_URL = "https://docs.heliyos.ai/changelog";
/** How long a registry answer is reused. */
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 3000;

const RELEASE = /^(\d+)\.(\d+)\.(\d+)$/;

/** Whether `candidate` is a newer stable release than `current`. Pre-releases and malformed versions never are. */
export function isNewer(candidate: string, current: string): boolean {
  const a = RELEASE.exec(candidate);
  const b = RELEASE.exec(current.replace(/-.*$/, ""));
  if (!a || !b) return false;
  for (let i = 1; i <= 3; i++) {
    const diff = Number(a[i]) - Number(b[i]);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

/** The one-line notice for the agent. */
export function noticeFor(latest: string, current: string): string {
  return (
    `Update available: Heliyos MCP ${latest} is published; this session runs ${current}. ` +
    "Tell the user once: restart the Heliyos MCP server (or update the Heliyos plugin) to get it, and if it still starts " +
    `the old version, change its command to \`npx -y @heliyos/heliyos-mcp@latest\`. What changed: ${CHANGELOG_URL}`
  );
}

/** The cache file: $XDG_CACHE_HOME/heliyos-mcp/update-check.json, or ~/.cache/heliyos-mcp/update-check.json. */
export function defaultCacheFile(env: Record<string, string | undefined> = process.env): string {
  const base = env.XDG_CACHE_HOME?.trim() || join(homedir(), ".cache");
  return join(base, "heliyos-mcp", "update-check.json");
}

interface CacheEntry {
  checkedAt: number;
  latest: string;
}

async function readCache(file: string): Promise<CacheEntry | undefined> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<CacheEntry>;
    return typeof parsed.checkedAt === "number" && typeof parsed.latest === "string"
      ? { checkedAt: parsed.checkedAt, latest: parsed.latest }
      : undefined;
  } catch {
    return undefined;
  }
}

async function writeCache(file: string, entry: CacheEntry): Promise<void> {
  try {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(entry), "utf8");
  } catch {
    // A read-only home folder only means the next session checks again.
  }
}

export interface UpdateCheckOptions {
  current: string;
  /** Injected for tests; the global fetch otherwise. */
  fetchImpl?: typeof fetch;
  cacheFile?: string;
  now?: () => number;
}

/**
 * The newer published version, or undefined when there is none, the check is
 * cached as up to date, or anything goes wrong. Never throws.
 */
export async function latestNewerVersion(options: UpdateCheckOptions): Promise<string | undefined> {
  const { current, fetchImpl = fetch, cacheFile = defaultCacheFile(), now = Date.now } = options;
  try {
    const cached = await readCache(cacheFile);
    let latest: string | undefined;
    if (cached && now() - cached.checkedAt >= 0 && now() - cached.checkedAt < CHECK_INTERVAL_MS) {
      latest = cached.latest;
    } else {
      const response = await fetchImpl(REGISTRY_LATEST_URL, {
        headers: { Accept: "application/json", "User-Agent": `heliyos-mcp/${current}` },
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return undefined;
      const body = (await response.json()) as { version?: unknown };
      if (typeof body.version !== "string") return undefined;
      latest = body.version;
      await writeCache(cacheFile, { checkedAt: now(), latest });
    }
    return isNewer(latest, current) ? latest : undefined;
  } catch {
    return undefined;
  }
}

let pending: string | undefined;

/** Starts the background check; the notice is held until the next successful tool result takes it. */
export function startUpdateCheck(options: UpdateCheckOptions): Promise<void> {
  return latestNewerVersion(options).then((latest) => {
    if (latest) {
      pending = noticeFor(latest, options.current);
      process.stderr.write(`heliyos-mcp: ${pending}\n`);
    }
  });
}

/** The notice, once: the first caller gets it and later callers get undefined. */
export function takeUpdateNotice(): string | undefined {
  const notice = pending;
  pending = undefined;
  return notice;
}

/** Test hook: sets or clears the held notice. */
export function setUpdateNoticeForTest(notice: string | undefined): void {
  pending = notice;
}
