export function calculateBackoff(
  attempt: number,
  baseDelayMs = 500,
  maxDelayMs = 10_000,
): number {
  const jitterMs = Math.floor(Math.random() * 1000);
  return Math.min(baseDelayMs * 2 ** attempt + jitterMs, maxDelayMs);
}
