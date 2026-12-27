import { expect, test } from '@playwright/test';
import { fillRegisterForm, login, nav, newUser, register } from './helpers';

test('a new user can register, sign in and log out', async ({ page }) => {
  const user = newUser();
  await register(page, user);
  await expect(page.getByText('Registered! Please sign in.')).toBeVisible();

  await login(page, user);
  await expect(page.getByText(`Hi, ${user.firstName}`)).toBeVisible();

  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(nav(page).getByRole('link', { name: 'Register' })).toBeVisible();
});

test('a wrong password shows an error and keeps the user signed out', async ({ page }) => {
  const user = newUser();
  await register(page, user);

  await page.getByPlaceholder('Username').fill(user.username);
  await page.getByPlaceholder('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('registering the same username twice is refused', async ({ page }) => {
  const user = newUser();
  await register(page, user);

  await fillRegisterForm(page, { ...user, userId: `${user.userId}-2` });
  await expect(page.getByText('Username already exists')).toBeVisible();
  await expect(page).toHaveURL(/\/register$/);
});

test('mismatched passwords are caught before anything is sent', async ({ page }) => {
  let registerCalls = 0;
  page.on('request', req => {
    if (req.url().includes('/api/v1/auth/register')) registerCalls++;
  });

  await fillRegisterForm(page, newUser(), 'secret124');

  await expect(page.getByText('Passwords do not match')).toBeVisible();
  expect(registerCalls).toBe(0);
});

test('protected pages send a signed-out visitor to the login page', async ({ page }) => {
  for (const path of ['/search', '/playlists']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});
