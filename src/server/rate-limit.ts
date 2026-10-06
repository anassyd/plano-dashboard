/**
 * Counts failures per key (e.g. "login:email:ip") in memory. Enough for one server process;
 * with several instances use a shared store such as Redis.
 */
const buckets = new Map<string, { count: number; until: number }>();

export function isLimited(key: string, max: number) {
  const b = buckets.get(key);
  if (!b) return false;
  if (b.until < Date.now()) {
    buckets.delete(key);
    return false;
  }
  return b.count >= max;
}

export function recordFailure(key: string, windowMinutes: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.until < now) buckets.set(key, { count: 1, until: now + windowMinutes * 60_000 });
  else b.count++;
}

export const clearFailures = (key: string) => buckets.delete(key);
