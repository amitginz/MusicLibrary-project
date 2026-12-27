import { expect, test } from '@playwright/test';
import { nav, signUpAndLogIn } from './helpers';

// A tiny inline image, so the mocked search results load no real thumbnails.
const THUMB =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="gray"/></svg>';

test('a user can create a playlist and delete it', async ({ page }) => {
  await signUpAndLogIn(page);
  await nav(page).getByRole('link', { name: 'Playlists' }).click();
  await expect(page.getByText('No playlists yet')).toBeVisible();

  await page.getByPlaceholder('New playlist…').fill('Road Trip');
  await page.getByRole('button', { name: '+' }).click();

  const row = page.locator('aside li', { hasText: 'Road Trip' });
  await expect(row).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Road Trip' })).toBeVisible();
  await expect(page.getByText('0 songs')).toBeVisible();

  await row.hover();
  await row.getByRole('button', { name: '✕' }).click();
  await expect(page.getByText('Playlist deleted')).toBeVisible();
  await expect(page.getByText('No playlists yet')).toBeVisible();
});

test('a search result can be added to a playlist', async ({ page }) => {
  // The YouTube search endpoint is mocked so the test needs no API key or quota.
  await page.route('**/api/v1/search?*', route =>
    route.fulfill({
      json: {
        items: [
          {
            videoId: 'e2eVideo001',
            title: 'Test Song &amp; Friends',
            thumbnail: THUMB,
            channelTitle: 'E2E Channel',
            duration: 'PT3M45S',
            viewCount: '1500000',
          },
        ],
      },
    }),
  );

  await signUpAndLogIn(page);
  await nav(page).getByRole('link', { name: 'Playlists' }).click();
  await page.getByPlaceholder('New playlist…').fill('Favorites');
  await page.getByRole('button', { name: '+' }).click();
  await expect(page.locator('aside li', { hasText: 'Favorites' })).toBeVisible();

  await nav(page).getByRole('link', { name: 'Search' }).click();
  await page.getByPlaceholder('Search YouTube…').fill('test song');
  await page.getByRole('button', { name: 'Search', exact: true }).click();

  const card = page.locator('div.group', { hasText: 'E2E Channel' });
  await expect(card).toContainText('03:45');
  await expect(card).toContainText('1.5M views');
  await card.getByRole('combobox').selectOption({ label: 'Favorites' });
  await card.getByRole('button', { name: '+' }).click();
  await expect(page.getByText('Added to playlist')).toBeVisible();

  await nav(page).getByRole('link', { name: 'Playlists' }).click();
  await expect(page.getByText('1 songs')).toBeVisible();
  await expect(page.getByText('Test Song & Friends')).toBeVisible();
});
