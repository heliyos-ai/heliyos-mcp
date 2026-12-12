/** Small shared helpers with no imports (safe to use from any module). */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * `text` without trailing slashes. A loop, not /\/+$/: that regex backtracks
 * polynomially on a long run of slashes that is not at the end (CodeQL js/polynomial-redos).
 */
export function trimTrailingSlashes(text: string): string {
  let end = text.length;
  while (end > 0 && text.charCodeAt(end - 1) === 47 /* "/" */) end--;
  return text.slice(0, end);
}
