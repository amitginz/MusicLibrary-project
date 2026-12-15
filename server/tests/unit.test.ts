import { describe, expect, it } from 'vitest';
import { safeFilename } from '../src/controllers/upload.controller';
import { decodeHtmlEntities, normalizeQuery } from '../src/services/youtube.service';

describe('safeFilename', () => {
  it.each([
    ['song.mp3', 'song.mp3'],
    ['../../server.js', 'server.js'],
    ['..\\..\\evil.mp3', 'evil.mp3'],
    ['/etc/passwd', 'passwd'],
    ['my song (live).mp3', 'my_song__live_.mp3'],
    ['..', 'upload.mp3'],
    ['.hidden.mp3', 'hidden.mp3'],
  ])('%s -> %s', (input, expected) => {
    expect(safeFilename(input)).toBe(expected);
  });
});

describe('normalizeQuery', () => {
  it('trims, collapses whitespace and lower-cases', () => {
    expect(normalizeQuery('  Bohemian   RHAPSODY ')).toBe('bohemian rhapsody');
  });
});

describe('decodeHtmlEntities', () => {
  it('decodes the escapes YouTube puts in titles', () => {
    expect(decodeHtmlEntities('מאיר &amp; אביתר בנאי')).toBe('מאיר & אביתר בנאי');
    expect(decodeHtmlEntities('Guns N&#39; Roses &quot;Live&quot; &#x2764;')).toBe('Guns N\' Roses "Live" ❤');
    expect(decodeHtmlEntities('&unknown; stays')).toBe('&unknown; stays');
  });
});
