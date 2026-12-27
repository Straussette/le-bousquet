import { expect, expectNoOverflow, openAs, switchTo, tab, test } from './fixtures';

test('the photo album: upload, shrink, caption, remove', async ({ page }) => {
  await openAs(page, 'anne');
  await tab(page, 'Souvenirs').click();
  await expect(page.getByRole('heading', { name: 'Souvenirs' })).toBeVisible();
  await expect(page.locator('.photo-thumb')).toHaveCount(4);
  expect(await page.locator('.photo-group').count()).toBeGreaterThanOrEqual(2);

  // A big phone photo is shrunk; a broken file is reported, not fatal.
  const jpeg = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 4032; c.height = 3024;
    const g = c.getContext('2d')!;
    g.fillStyle = '#4f6b3a'; g.fillRect(0, 0, 4032, 3024);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.locator('input[type=file]').setInputFiles([
    { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') },
  ]);
  await expect(page.getByText('Ces photos n’ont pas pu être ajoutées')).toBeVisible();
  await page.locator('.dialog button').first().click();
  await expect(page.locator('.photo-thumb')).toHaveCount(5);

  // An iPhone HEIC picture is converted in the browser (Chromium cannot open it natively).
  await page.locator('input[type=file]').setInputFiles(new URL('./files/IMG_0002.heic', import.meta.url).pathname);
  await expect(page.locator('.photo-thumb')).toHaveCount(6, { timeout: 30_000 });
  await page.locator('.photo-thumb').first().click();
  await expect(page.locator('.photo-full img')).toBeVisible();
  expect(await page.locator('.photo-full img').evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1600, 1200]);
  await page.goBack();

  await page.locator('.photo-thumb').first().click();
  const img = page.locator('.photo-full img');
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1600, 1200]);
  await page.getByRole('button', { name: 'Ajouter une légende' }).click();
  await page.getByLabel('Légende').fill('Le grand ménage');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Le grand ménage')).toBeVisible();
  await expect(page.getByText('Ajoutée par Anne')).toBeVisible();
  await page.getByRole('button', { name: 'Plus ancienne ›' }).click();
  await expect(page.getByText('2 / 6')).toBeVisible();

  // Léa can remove her photo, not Claire's.
  await switchTo(page, 'lea');
  await page.goto('/#/souvenir/ph1');
  await expect(page.getByText('Ajoutée par Claire')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retirer la photo' })).toHaveCount(0);
  await page.goto('/#/souvenir/ph2');
  await page.getByRole('button', { name: 'Retirer la photo' }).click();
  await page.locator('.dialog').getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByRole('heading', { name: 'Souvenirs' })).toBeVisible();
  await expect(page.locator('.photo-thumb')).toHaveCount(5);
  await expectNoOverflow(page);
});

test('comments under a photo: write, read on the thumbnail, remove', async ({ page }) => {
  await openAs(page, 'lea');
  await page.goto('/#/souvenir/ph1');
  const comments = page.getByRole('region', { name: 'Commentaires' });
  await expect(comments.getByRole('heading', { name: '2 commentaires' })).toBeVisible();
  await expect(comments.getByText('On s’est bien réchauffés ce soir-là !')).toBeVisible();
  // Léa removes only her own comments.
  await expect(comments.getByRole('button', { name: 'Retirer' })).toHaveCount(1);

  await expect(comments.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
  await comments.getByLabel('Votre commentaire').fill('Et le gâteau de papi\naprès le feu');
  await comments.getByRole('button', { name: 'Envoyer' }).click();
  await expect(comments.getByRole('heading', { name: '3 commentaires' })).toBeVisible();
  await expect(comments.getByText('après le feu')).toBeVisible();
  await expect(comments.getByLabel('Votre commentaire')).toHaveValue('');

  await page.goto('/#/souvenirs');
  await expect(page.getByRole('link', { name: 'Premier feu de la saison, 3 commentaires' })).toBeVisible();
  await expect(page.locator('.photo-count', { hasText: '3' })).toBeVisible();

  // A manager removes anyone's comment.
  await switchTo(page, 'anne');
  await page.goto('/#/souvenir/ph1');
  await expect(comments.getByRole('button', { name: 'Retirer' })).toHaveCount(3);
  await comments.getByRole('button', { name: 'Retirer' }).first().click();
  await page.locator('.dialog').getByRole('button', { name: 'Retirer' }).click();
  await expect(comments.getByRole('heading', { name: '2 commentaires' })).toBeVisible();
  await expect(comments.getByText('On s’est bien réchauffés ce soir-là !')).toHaveCount(0);

  await page.goto('/#/souvenir/ph3');
  await expect(comments.getByText('Pas encore de commentaire.')).toBeVisible();
  await expectNoOverflow(page);
});
