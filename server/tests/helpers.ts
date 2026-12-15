import request from 'supertest';
import app from '../src/app';

export const api = () => request(app);

export async function registerAndLogin(username = 'alice'): Promise<string> {
  await api()
    .post('/api/v1/auth/register')
    .send({ userId: `${username}-id`, username, firstName: 'Test', password: 'secret123' })
    .expect(201);
  const res = await api().post('/api/v1/auth/login').send({ username, password: 'secret123' }).expect(200);
  return res.body.token as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
