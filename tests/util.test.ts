/**
 * Shared helpers: trimTrailingSlashes, which replaced a regex CodeQL flagged as
 * polynomial on long runs of slashes.
 */
import { describe, expect, it } from "vitest";
import { trimTrailingSlashes } from "../src/util.js";

describe("trimTrailingSlashes", () => {
  it("removes every trailing slash and nothing else", () => {
    expect(trimTrailingSlashes("https://api.example.com/")).toBe("https://api.example.com");
    expect(trimTrailingSlashes("https://api.example.com/v1///")).toBe("https://api.example.com/v1");
    expect(trimTrailingSlashes("https://api.example.com")).toBe("https://api.example.com");
    expect(trimTrailingSlashes("///")).toBe("");
    expect(trimTrailingSlashes("")).toBe("");
  });

  it("stays linear on a long run of slashes that is not at the end", () => {
    const hostile = `https://x${"/".repeat(200_000)}y`;
    const started = performance.now();
    expect(trimTrailingSlashes(hostile)).toBe(hostile);
    expect(performance.now() - started).toBeLessThan(50);
  });
});
