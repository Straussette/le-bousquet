import { readFile } from 'node:fs/promises';
import { expect, expectNoOverflow, openAs, tab, test } from './fixtures';

// The map background comes from the IGN: tests never depend on it.
test.beforeEach(async ({ context }) => {
  await context.route('https://data.geopf.fr/**', (r) => r.abort());
});

test('hikes: list, one hike, its file, all paths', async ({ page }) => {
  await openAs(page, 'lea');
  await tab(page, 'Balades').click();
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
  await expect(page.locator('.hike-facts')).toContainText('En trail35 min');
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

test('a free walk: every path, my position, the way home', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 45.8, longitude: 1.87, accuracy: 10 });
  await openAs(page, 'lea', '/#/balades');
  await page.getByRole('button', { name: /Balade libre/ }).click();
  await expect(page.locator('path.family-paths')).toHaveCount(1);
  await expect(page.locator('path.me-dot')).toHaveCount(1);
  await expect(page.getByText('Vous êtes sur un chemin connu.')).toBeVisible();
  await context.setGeolocation({ latitude: 45.79, longitude: 1.95, accuracy: 10 });
  await expect(page.getByText(/chemin connu le plus proche est à .* Le Bousquet est à 6,\d km/)).toBeVisible();
  // The map followed: the dot is still in view.
  await expect(page.locator('path.me-dot')).toBeInViewport();
  await expectNoOverflow(page);
});

test('photos on a hike, for the family only', async ({ page }) => {
  await openAs(page, 'lea', '/#/balades');
  await page.getByRole('button', { name: /Le tour du lac/ }).click();
  await expect(page.locator('.photo-thumb')).toHaveCount(1);
  const jpeg = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 800; c.height = 600;
    c.getContext('2d')!.fillRect(0, 0, 800, 600);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'lac.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) });
  await expect(page.locator('.photo-thumb')).toHaveCount(2);
  await page.locator('.photo-thumb').first().click();
  await expect(page.getByText('1 / 2')).toBeVisible();
  await page.getByRole('link', { name: '‹ La balade' }).click();
  await expect(page.getByRole('heading', { name: 'Photos de la balade' })).toBeVisible();
  await expect(page.locator('path.hike-line')).toHaveCount(1);

  // The same photo is in the album, where its hike can be changed.
  await tab(page, 'Souvenirs').click();
  await expect(page.locator('.photo-thumb')).toHaveCount(5);
  await page.goto('/#/souvenir/ph2');
  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.getByLabel('Balade (facultatif)').selectOption({ label: 'Le petit tour (exemple)' });
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('link', { name: 'Le petit tour (exemple)' }).click();
  await expect(page.locator('.photo-thumb')).toHaveCount(1);

  await page.goto('/#/livret/33333333-3333-4333-8333-333333333333/balades');
  await page.reload();
  await page.getByRole('button', { name: /Le tour du lac/ }).click();
  await expect(page.getByRole('button', { name: 'Télécharger le tracé' })).toBeVisible();
  await expect(page.getByText('Photos de la balade')).toHaveCount(0);
});

test('the profile of a hike, and the map in climbs and descents', async ({ page }) => {
  await openAs(page, 'lea', '/#/balades');
  await page.getByRole('button', { name: /Le tour du lac/ }).click();
  await expect(page.getByLabel('Couleurs du dénivelé')).toBeVisible();
  await page.getByRole('button', { name: 'Dénivelé' }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(0);
  expect(await page.locator('path.slope-line').count()).toBeGreaterThan(1);
  await expect(page.locator('.hike-arrow')).toHaveCount(8);
  await expect(page.locator('path.spot-dot')).toHaveCount(0);

  // Touching the middle of the drawing: the text and the mark on the map follow.
  const slider = page.getByLabel('Se déplacer le long de la balade');
  const box = (await slider.boundingBox())!;
  await slider.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.getByText(/À 2,9 km du départ : \d+ m d’altitude/)).toBeVisible();
  await expect(page.locator('path.spot-dot')).toBeInViewport();
  await page.getByRole('button', { name: 'Carte simple' }).click();
  await expect(page.locator('path.hike-line')).toHaveCount(1);
  await expectNoOverflow(page);
});
