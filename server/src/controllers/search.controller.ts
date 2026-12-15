import { Response } from 'express';
import { AuthRequest } from '../types';
import { searchYouTube } from '../services/youtube.service';

const MAX_QUERY_LENGTH = 100;

export async function search(req: AuthRequest, res: Response): Promise<void> {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!query) {
    res.status(400).json({ error: 'Query is required' });
    return;
  }
  if (query.length > MAX_QUERY_LENGTH) {
    res.status(400).json({ error: `Query must be at most ${MAX_QUERY_LENGTH} characters` });
    return;
  }
  const { items, cached } = await searchYouTube(query);
  res.set('X-Cache', cached ? 'HIT' : 'MISS');
  res.json({ items });
}
