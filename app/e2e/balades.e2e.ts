import { readFile } from 'node:fs/promises';
import { expect, expectNoOverflow, openAs, test } from './fixtures';

// The map background comes from the IGN: tests never depend on it.
test.beforeEach(async ({ context }) => {
  await context.route('https://data.geopf.fr/**', (r) => r.abort());
});

test('hikes: list, one hike, its file, all paths', async ({ page }) => {
  await openAs(page, 'lea');
  await page.locator('a.house-card', { hasText: 'Balades' }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(3);
  await expect(page.locator('path.family-paths')).toHaveCount(0);
  await page.getByLabel(/Montrer tous les chemins/).check();
  await expect(page.locator('path.family-paths')).toHaveCount(1);
  await expectNoOverflow(page);

  // A dangerous hike says so in the list, and in full once opened.
  await page.getByRole('button', { name: /La grande boucle.*À lire avant de partir/ }).click();
  await expect(page.getByText('Exemple : la descente est raide.')).toBeVisible();
  await page.getByRole('button', { name: 'Voir toutes les balades' }).click();

  await page.getByRole('button', { name: /Le tour du lac/ }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(1);
  await expect(page.getByText('5,8 km')).toBeVisible();
  await expect(page.getByText('1 h 45')).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger le tracé' }).click()]);
  expect(file.suggestedFilename()).toBe('le-tour-du-lac-exemple.gpx');
  expect(await readFile(await file.path(), 'utf8')).toContain('<trkpt ');
  await page.getByRole('button', { name: 'Voir toutes les balades' }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(3);
});

test('hikes: where am I', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 45.8, longitude: 1.87, accuracy: 10 });
  await openAs(page, 'lea', '/#/balades');
  await page.getByRole('button', { name: 'Où suis-je ?' }).click();
  await expect(page.locator('path.me-dot')).toHaveCount(1);
  await expect(page.getByText('Vous êtes le point bleu.')).toBeVisible();
  await page.getByRole('button', { name: /Le petit tour/ }).click();
  await expect(page.getByText('Vous êtes sur le chemin de la balade.')).toBeVisible();
  // Walking away from the path.
  await context.setGeolocation({ latitude: 45.75, longitude: 1.87, accuracy: 10 });
  await expect(page.getByText(/Vous êtes à [\d,]+ km du chemin/)).toBeVisible();
  await page.getByRole('button', { name: 'Cacher ma position' }).click();
  await expect(page.locator('path.me-dot')).toHaveCount(0);
});

test('hikes: position refused, said plainly', async ({ page }) => {
  await openAs(page, 'lea', '/#/balades');
  await page.getByRole('button', { name: 'Où suis-je ?' }).click();
  await expect(page.getByText('Votre téléphone ne donne pas votre position.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Où suis-je ?' })).toBeEnabled();
});

test('hikes for guests, with the guide link only', async ({ page }) => {
  await openAs(page, 'anne', '/#/livret/33333333-3333-4333-8333-333333333333');
  await page.getByRole('link', { name: /Balades/ }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(3);
  await expect(page.locator('.tabs')).toHaveCount(0);
  await expectNoOverflow(page);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Bienvenue au Bousquet' })).toBeVisible();

  await page.goto('/#/livret/33333333-3333-4333-8333-000000000000/balades');
  await page.reload();
  await expect(page.getByText('Ce lien n’est plus valable')).toBeVisible();
});
