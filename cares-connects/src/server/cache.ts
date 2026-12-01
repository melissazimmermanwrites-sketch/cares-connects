/**
 * A small in-memory cache for public data that changes rarely, such as the category and county
 * counts shown on every page.
 *
 * Each Cloudflare Worker instance keeps its own copy, so a value can be up to `ttlMs` old on an
 * instance that didn't handle the edit. Admin saves clear this instance's copy straight away.
 * Without this, every page render (including search-engine crawlers) re-ran the count queries
 * against Turso, which is what used up the monthly rows-read quota in November 2026.
 */

interface Entry {
  expires: number;
  value: Promise<unknown>;
}

const entries = new Map<string, Entry>();

/** Returns the cached value for `key`, or runs `load` and keeps its result for `ttlMs`. */
export function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = entries.get(key);
  if (hit && hit.expires > now) return hit.value as Promise<T>;

  const value = load();
  entries.set(key, { expires: now + ttlMs, value });
  // A failed load shouldn't be served from the cache.
  value.catch(() => {
    if (entries.get(key)?.value === value) entries.delete(key);
  });
  return value;
}

/** Drops every cached value. Call after an admin change to listings or categories. */
export function clearCache(): void {
  entries.clear();
}
