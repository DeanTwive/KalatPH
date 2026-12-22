/**
 * Time-invariant logarithmic Hot Score (ADR-004, planning/v2.0/04-architecture-and-development.md)
 * Eliminates background cron decay sweeps and keeps cursor pagination consistent.
 */
const EPOCH_ORIGIN_SEC = 1735689600; // 2025-01-01T00:00:00Z

export function computeHotScore(upvotesCount: number, createdAtMs: number): number {
  const order = Math.log10(Math.max(Math.abs(upvotesCount), 1));
  const sign = upvotesCount > 0 ? 1 : upvotesCount < 0 ? -1 : 0;
  const seconds = createdAtMs / 1000 - EPOCH_ORIGIN_SEC;
  return Number((sign * order + seconds / 45000).toFixed(7));
}
