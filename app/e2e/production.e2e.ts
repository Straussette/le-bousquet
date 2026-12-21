import { expect, test } from './fixtures';

// The real build (dist/, with the Supabase settings) against the live database. CI only.
test.skip(!process.env.E2E_PROD, 'needs E2E_PROD=1 and a real build in dist/');
test.use({ baseURL: 'http://localhost:4174' });

test('the real site opens on the login page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Recevoir mon code' })).toBeVisible();
  await expect(page.locator('.demo-bar')).toHaveCount(0);
});

test('the real site reaches the database', async ({ page }) => {
  // An unknown guide link: the database answers that it is not valid.
  await page.goto('/#/livret/00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('Ce lien n’est plus valable')).toBeVisible();
});
