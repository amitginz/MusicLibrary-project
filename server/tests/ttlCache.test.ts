import { describe, expect, it, vi } from 'vitest';
import { TtlCache } from '../src/lib/ttlCache';

function makeCache(maxEntries = 3, ttlMs = 1000) {
  let now = 0;
  const cache = new TtlCache<string>({ ttlMs, maxEntries, now: () => now });
  return { cache, advance: (ms: number) => (now += ms) };
}

describe('TtlCache', () => {
  it('returns a value until its TTL passes', () => {
    const { cache, advance } = makeCache();
    cache.set('a', 'A');
    advance(999);
    expect(cache.get('a')).toBe('A');
    advance(1);
    expect(cache.get('a')).toBeUndefined();
  });

  it('evicts the least recently used entry when full', () => {
    const { cache } = makeCache(2);
    cache.set('a', 'A');
    cache.set('b', 'B');
    cache.get('a'); // a is now more recent than b
    cache.set('c', 'C');
    expect(cache.get('a')).toBe('A');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe('C');
  });

  it('loads once and serves later calls from the cache', async () => {
    const { cache } = makeCache();
    const load = vi.fn(async () => 'value');
    expect(await cache.getOrLoad('k', load)).toEqual({ value: 'value', hit: false });
    expect(await cache.getOrLoad('k', load)).toEqual({ value: 'value', hit: true });
    expect(load).toHaveBeenCalledTimes(1);
    expect(cache.stats()).toEqual({ hits: 1, misses: 1, size: 1 });
  });

  it('de-duplicates concurrent loads of the same key', async () => {
    const { cache } = makeCache();
    let resolve!: (v: string) => void;
    const load = vi.fn(() => new Promise<string>(r => (resolve = r)));
    const calls = Promise.all([cache.getOrLoad('k', load), cache.getOrLoad('k', load), cache.getOrLoad('k', load)]);
    resolve('once');
    const results = await calls;
    expect(load).toHaveBeenCalledTimes(1);
    expect(results.map(r => r.value)).toEqual(['once', 'once', 'once']);
  });

  it('does not cache failures', async () => {
    const { cache } = makeCache();
    const load = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('ok');
    await expect(cache.getOrLoad('k', load)).rejects.toThrow('boom');
    expect(await cache.getOrLoad('k', load)).toEqual({ value: 'ok', hit: false });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reloads after expiry', async () => {
    const { cache, advance } = makeCache();
    const load = vi.fn(async () => 'v');
    await cache.getOrLoad('k', load);
    advance(1000);
    expect((await cache.getOrLoad('k', load)).hit).toBe(false);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
