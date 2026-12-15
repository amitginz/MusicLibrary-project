/**
 * A small LRU cache with a per-entry time-to-live.
 *
 * - Entries expire `ttlMs` after they were written.
 * - When the cache is full, the least recently used entry is evicted.
 * - `getOrLoad` de-duplicates concurrent loads of the same key, so ten users
 *   searching the same thing at once trigger a single upstream call.
 * - Failed loads are never cached.
 */
export interface TtlCacheOptions {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  size: number;
}

interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private hits = 0;
  private misses = 0;

  constructor(options: TtlCacheOptions) {
    if (options.maxEntries < 1) throw new Error('maxEntries must be at least 1');
    this.ttlMs = options.ttlMs;
    this.maxEntries = options.maxEntries;
    this.now = options.now ?? Date.now;
  }

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    // Re-insert to mark as most recently used (Map keeps insertion order).
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value as string;
      this.entries.delete(oldest);
    }
  }

  /** Returns the cached value, or loads it once and caches it. `hit` tells which. */
  async getOrLoad(key: string, load: () => Promise<V>): Promise<{ value: V; hit: boolean }> {
    const cached = this.get(key);
    if (cached !== undefined) {
      this.hits++;
      return { value: cached, hit: true };
    }

    const pending = this.inFlight.get(key);
    if (pending) {
      this.hits++;
      return { value: await pending, hit: true };
    }

    this.misses++;
    const promise = load();
    this.inFlight.set(key, promise);
    try {
      const value = await promise;
      this.set(key, value);
      return { value, hit: false };
    } finally {
      this.inFlight.delete(key);
    }
  }

  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats(): CacheStats {
    return { hits: this.hits, misses: this.misses, size: this.entries.size };
  }
}
