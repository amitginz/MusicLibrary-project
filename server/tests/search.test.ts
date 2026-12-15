import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTestDb } from './db';
import { api, bearer, registerAndLogin } from './helpers';
import { searchCache } from '../src/services/youtube.service';

useTestDb();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function fakeYouTube() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    if (url.includes('/search?')) {
      return json({
        items: [
          {
            id: { videoId: 'abc123' },
            snippet: { title: 'Song', channelTitle: 'Channel', thumbnails: { medium: { url: 'http://img' } } },
          },
        ],
      });
    }
    return json({ items: [{ id: 'abc123', contentDetails: { duration: 'PT3M5S' }, statistics: { viewCount: '42' } }] });
  });
}

describe('search', () => {
  let token: string;

  beforeEach(async () => {
    searchCache.clear();
    token = await registerAndLogin();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns YouTube results merged with video details', async () => {
    fakeYouTube();
    const res = await api().get('/api/v1/search?q=song').set(bearer(token)).expect(200);
    expect(res.body.items).toEqual([
      {
        videoId: 'abc123',
        title: 'Song',
        thumbnail: 'http://img',
        channelTitle: 'Channel',
        duration: 'PT3M5S',
        viewCount: '42',
      },
    ]);
  });

  it('serves repeated queries from the cache, ignoring case and spacing', async () => {
    const fetchSpy = fakeYouTube();
    const first = await api().get('/api/v1/search?q=Bohemian%20Rhapsody').set(bearer(token)).expect(200);
    const second = await api().get('/api/v1/search?q=%20bohemian%20%20RHAPSODY').set(bearer(token)).expect(200);

    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body).toEqual(first.body);
    expect(fetchSpy).toHaveBeenCalledTimes(2); // one search + one details call, for both requests
  });

  it('reports YouTube failures as 502 and does not cache them', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ error: 'quotaExceeded' }, 403));
    await api().get('/api/v1/search?q=song').set(bearer(token)).expect(502);

    fetchSpy.mockRestore();
    fakeYouTube();
    const retry = await api().get('/api/v1/search?q=song').set(bearer(token)).expect(200);
    expect(retry.headers['x-cache']).toBe('MISS');
  });

  it('validates the query and requires auth', async () => {
    await api().get('/api/v1/search?q=song').expect(401);
    await api().get('/api/v1/search?q=%20%20').set(bearer(token)).expect(400);
    await api().get(`/api/v1/search?q=${'a'.repeat(101)}`).set(bearer(token)).expect(400);
  });
});
