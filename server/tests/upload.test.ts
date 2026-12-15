import fs from 'fs';
import path from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { useTestDb } from './db';
import { api, bearer, registerAndLogin } from './helpers';

useTestDb();

const uploadsDir = path.join(__dirname, '../uploads');
const written: string[] = [];

afterAll(() => {
  for (const file of written) fs.rmSync(file, { force: true });
});

async function setup() {
  const token = await registerAndLogin();
  const res = await api().post('/api/v1/playlists').set(bearer(token)).send({ name: 'Local' }).expect(201);
  return { token, playlistId: res.body._id as string };
}

describe('mp3 upload (local disk fallback)', () => {
  it('stores the file inside the uploads folder and adds it to the playlist', async () => {
    const { token, playlistId } = await setup();
    const res = await api()
      .post('/api/v1/upload/mp3')
      .set(bearer(token))
      .field('playlistId', playlistId)
      .attach('mp3', Buffer.from('ID3 fake mp3'), { filename: 'my song.mp3', contentType: 'audio/mpeg' })
      .expect(201);

    const stored = path.join(uploadsDir, path.basename(res.body.cloudinaryUrl));
    written.push(stored);
    expect(res.body.cloudinaryUrl).toMatch(/^\/uploads\/\d+-my_song\.mp3$/);
    expect(fs.existsSync(stored)).toBe(true);

    const list = await api().get('/api/v1/playlists').set(bearer(token)).expect(200);
    expect(list.body[0].songs[0]).toMatchObject({ title: 'my song', isLocal: true });
  });

  it('rejects files that are not MP3 with 400', async () => {
    const { token, playlistId } = await setup();
    await api()
      .post('/api/v1/upload/mp3')
      .set(bearer(token))
      .field('playlistId', playlistId)
      .attach('mp3', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
      .expect(400);
  });

  it('requires a playlist the user owns', async () => {
    const { playlistId } = await setup();
    const other = await registerAndLogin('mallory');
    await api()
      .post('/api/v1/upload/mp3')
      .set(bearer(other))
      .field('playlistId', playlistId)
      .attach('mp3', Buffer.from('ID3'), { filename: 'a.mp3', contentType: 'audio/mpeg' })
      .expect(404);
  });
});
