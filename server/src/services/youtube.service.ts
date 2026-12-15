import { env } from '../config/env';
import { HttpError } from '../lib/httpError';
import { TtlCache } from '../lib/ttlCache';
import { YouTubeItem } from '../types';

const API = 'https://www.googleapis.com/youtube/v3';

interface SearchResponse {
  items?: Array<{
    id: { videoId: string };
    snippet: { title: string; channelTitle: string; thumbnails?: { medium?: { url: string } } };
  }>;
}

interface VideosResponse {
  items?: Array<{
    id: string;
    contentDetails?: { duration?: string };
    statistics?: { viewCount?: string };
  }>;
}

/**
 * Each YouTube search costs 100 units of a 10,000-unit daily quota (plus 1 for
 * the video details), so an uncached app runs out after ~100 searches a day.
 * Popular queries repeat, so results are cached for SEARCH_CACHE_TTL_SECONDS.
 */
export const searchCache = new TtlCache<YouTubeItem[]>({
  ttlMs: env.SEARCH_CACHE_TTL_SECONDS * 1000,
  maxEntries: env.SEARCH_CACHE_MAX_ENTRIES,
});

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** YouTube returns titles HTML-escaped ("Tom &amp; Jerry"); React would show the escapes literally. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** "  Bohemian   RHAPSODY " and "bohemian rhapsody" share one cache entry. */
export function normalizeQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    // Quota exhaustion and bad keys come back as 403/400: report them instead of
    // silently returning "no results".
    throw new HttpError(502, `YouTube API request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

async function fetchFromYouTube(query: string): Promise<YouTubeItem[]> {
  const key = env.YOUTUBE_API_KEY;
  const searchData = await getJson<SearchResponse>(
    `${API}/search?part=snippet&maxResults=12&q=${encodeURIComponent(query)}&type=video&key=${key}`,
  );
  const items = searchData.items ?? [];
  if (!items.length) return [];

  const videoIds = items.map(item => item.id.videoId).join(',');
  const statsData = await getJson<VideosResponse>(
    `${API}/videos?part=contentDetails,statistics&id=${videoIds}&key=${key}`,
  );
  const details = new Map((statsData.items ?? []).map(v => [v.id, v]));

  return items.map(item => {
    const videoId = item.id.videoId;
    const d = details.get(videoId);
    return {
      videoId,
      title: decodeHtmlEntities(item.snippet.title),
      thumbnail: item.snippet.thumbnails?.medium?.url ?? '',
      channelTitle: decodeHtmlEntities(item.snippet.channelTitle),
      duration: d?.contentDetails?.duration ?? 'PT0S',
      viewCount: d?.statistics?.viewCount ?? '0',
    };
  });
}

export async function searchYouTube(query: string): Promise<{ items: YouTubeItem[]; cached: boolean }> {
  const normalized = normalizeQuery(query);
  const { value, hit } = await searchCache.getOrLoad(normalized, () => fetchFromYouTube(normalized));
  return { items: value, cached: hit };
}
