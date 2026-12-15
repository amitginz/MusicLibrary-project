import { describe, expect, it } from 'vitest';
import { useTestDb } from './db';
import { api, bearer, registerAndLogin } from './helpers';

useTestDb();

const song = { videoId: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up' };

async function createPlaylist(token: string, name = 'Favorites') {
  const res = await api().post('/api/v1/playlists').set(bearer(token)).send({ name }).expect(201);
  return res.body._id as string;
}

describe('playlists', () => {
  it('creates and lists a playlist', async () => {
    const token = await registerAndLogin();
    await createPlaylist(token, '  Road trip  ');
    const res = await api().get('/api/v1/playlists').set(bearer(token)).expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Road trip');
  });

  it('requires a name', async () => {
    const token = await registerAndLogin();
    await api().post('/api/v1/playlists').set(bearer(token)).send({ name: '   ' }).expect(400);
  });

  it("keeps users out of each other's playlists", async () => {
    const alice = await registerAndLogin('alice');
    const bob = await registerAndLogin('bob');
    const id = await createPlaylist(alice);

    const bobsList = await api().get('/api/v1/playlists').set(bearer(bob)).expect(200);
    expect(bobsList.body).toHaveLength(0);
    await api().post(`/api/v1/playlists/${id}/songs`).set(bearer(bob)).send(song).expect(404);
    await api().delete(`/api/v1/playlists/${id}`).set(bearer(bob)).expect(404);

    const alicesList = await api().get('/api/v1/playlists').set(bearer(alice)).expect(200);
    expect(alicesList.body).toHaveLength(1);
  });

  it('adds a song once and rejects duplicates', async () => {
    const token = await registerAndLogin();
    const id = await createPlaylist(token);
    const res = await api().post(`/api/v1/playlists/${id}/songs`).set(bearer(token)).send(song).expect(201);
    expect(res.body.songs).toHaveLength(1);
    await api().post(`/api/v1/playlists/${id}/songs`).set(bearer(token)).send(song).expect(409);
  });

  it('updates a rating and rejects out-of-range values', async () => {
    const token = await registerAndLogin();
    const id = await createPlaylist(token);
    const added = await api().post(`/api/v1/playlists/${id}/songs`).set(bearer(token)).send(song).expect(201);
    const songId = added.body.songs[0]._id;

    const updated = await api()
      .patch(`/api/v1/playlists/${id}/songs/${songId}`)
      .set(bearer(token))
      .send({ rating: 4 })
      .expect(200);
    expect(updated.body.songs[0].rating).toBe(4);

    await api().patch(`/api/v1/playlists/${id}/songs/${songId}`).set(bearer(token)).send({ rating: 6 }).expect(400);
  });

  it('deletes a song and a playlist', async () => {
    const token = await registerAndLogin();
    const id = await createPlaylist(token);
    const added = await api().post(`/api/v1/playlists/${id}/songs`).set(bearer(token)).send(song).expect(201);
    const songId = added.body.songs[0]._id;

    const afterDelete = await api().delete(`/api/v1/playlists/${id}/songs/${songId}`).set(bearer(token)).expect(200);
    expect(afterDelete.body.songs).toHaveLength(0);

    await api().delete(`/api/v1/playlists/${id}`).set(bearer(token)).expect(200);
    const list = await api().get('/api/v1/playlists').set(bearer(token)).expect(200);
    expect(list.body).toHaveLength(0);
  });

  it('answers malformed ids with 400, not 500', async () => {
    const token = await registerAndLogin();
    const id = await createPlaylist(token);
    await api().delete('/api/v1/playlists/not-an-id').set(bearer(token)).expect(400);
    await api().post('/api/v1/playlists/not-an-id/songs').set(bearer(token)).send(song).expect(400);
    await api().delete(`/api/v1/playlists/${id}/songs/not-an-id`).set(bearer(token)).expect(400);
  });
});
