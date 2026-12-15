import { describe, expect, it } from 'vitest';
import { useTestDb } from './db';
import { api, bearer, registerAndLogin } from './helpers';

useTestDb();

describe('auth', () => {
  it('registers, logs in and returns the current user', async () => {
    const token = await registerAndLogin('alice');
    const me = await api().get('/api/v1/auth/me').set(bearer(token)).expect(200);
    expect(me.body).toMatchObject({ username: 'alice', firstName: 'Test' });
    expect(me.body).not.toHaveProperty('password');
  });

  it('treats usernames case-insensitively and rejects duplicates', async () => {
    await registerAndLogin('alice');
    await api()
      .post('/api/v1/auth/register')
      .send({ userId: 'other-id', username: 'ALICE', firstName: 'X', password: 'secret123' })
      .expect(409);
  });

  it('rejects a wrong password with 401', async () => {
    await registerAndLogin('alice');
    await api().post('/api/v1/auth/login').send({ username: 'alice', password: 'wrong-pass' }).expect(401);
  });

  it('validates the registration body', async () => {
    const res = await api()
      .post('/api/v1/auth/register')
      .send({ userId: 'x', username: 'ab', firstName: 'X', password: '123' })
      .expect(400);
    expect(res.body.details).toHaveProperty('username');
    expect(res.body.details).toHaveProperty('password');
  });

  it('protects routes: missing and invalid tokens get 401', async () => {
    await api().get('/api/v1/auth/me').expect(401);
    await api().get('/api/v1/auth/me').set(bearer('not-a-jwt')).expect(401);
  });
});
