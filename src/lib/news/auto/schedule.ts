export const DEFAULT_TOPIC_INTERVAL = 2; // Hours

export const TOPIC_INTERVAL_OPTIONS = [
  { hours: 1, label: "Every 1 hour" },
  { hours: 2, label: "Every 2 hours" },
  { hours: 3, label: "Every 3 hours" },
  { hours: 4, label: "Every 4 hours" },
  { hours: 5, label: "Every 5 hours" },
  { hours: 6, label: "Every 6 hours" },
  { hours: 8, label: "Every 8 hours" },
  { hours: 12, label: "Every 12 hours" },
  { hours: 24, label: "Every 24 hours" },
] as const;

/**
 * Checks whether a topic has reached or exceeded its scheduled interval since the last auto draft.
 * If never drafted, it is always considered due.
 */
export function isTopicDue(
  lastDraftedAt: string | number | null | undefined,
  intervalHours: number,
  now: number = Date.now(),
): boolean {
  if (!lastDraftedAt) return true;
  const lastTime = typeof lastDraftedAt === "number" ? lastDraftedAt : Date.parse(lastDraftedAt);
  if (Number.isNaN(lastTime)) return true;
  return now - lastTime >= intervalHours * 3_600_000;
}

/**
 * Calculates remaining minutes until the next scheduled draft for a topic.
 * Returns 0 if already due or never drafted.
 */
export function topicRemainingMinutes(
  lastDraftedAt: string | number | null | undefined,
  intervalHours: number,
  now: number = Date.now(),
): number {
  if (!lastDraftedAt) return 0;
  const lastTime = typeof lastDraftedAt === "number" ? lastDraftedAt : Date.parse(lastDraftedAt);
  if (Number.isNaN(lastTime)) return 0;
  const elapsed = now - lastTime;
  const intervalMs = intervalHours * 3_600_000;
  if (elapsed >= intervalMs) return 0;
  return Math.max(1, Math.ceil((intervalMs - elapsed) / 60_000));
}

/** ISO timestamp for N hours ago (for recent activity windows). */
export function recentCutoffIso(hours = 48): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

/** Returns the current timestamp (safe helper for components). */
export function currentTimestamp(): number {
  return Date.now();
}
