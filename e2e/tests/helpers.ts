import { expect, type Page } from '@playwright/test';

export interface TestUser {
  userId: string;
  username: string;
  firstName: string;
  password: string;
}

/** A fresh user per test, so tests can run in parallel against one database. */
export function newUser(): TestUser {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return { userId: `id-${id}`, username: `user_${id}`, firstName: 'Dana', password: 'secret123' };
}

export async function fillRegisterForm(page: Page, user: TestUser, confirm = user.password): Promise<void> {
  await page.goto('/register');
  await page.getByPlaceholder('ID Number').fill(user.userId);
  await page.getByPlaceholder('Username').fill(user.username);
  await page.getByPlaceholder('First Name').fill(user.firstName);
  await page.getByPlaceholder('Password', { exact: true }).fill(user.password);
  await page.getByPlaceholder('Confirm Password').fill(confirm);
  await page.getByRole('button', { name: 'Register' }).click();
}

export async function register(page: Page, user: TestUser): Promise<void> {
  await fillRegisterForm(page, user);
  await expect(page).toHaveURL(/\/login$/);
}

/** Links in the top navigation bar (pages repeat some of the same words). */
export const nav = (page: Page) => page.getByRole('navigation');

export async function login(page: Page, user: TestUser): Promise<void> {
  await page.goto('/login');
  await page.getByPlaceholder('Username').fill(user.username);
  await page.getByPlaceholder('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/search$/);
}

export async function signUpAndLogIn(page: Page): Promise<TestUser> {
  const user = newUser();
  await register(page, user);
  await login(page, user);
  return user;
}
