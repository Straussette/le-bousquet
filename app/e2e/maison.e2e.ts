import { expect, expectNoOverflow, openAs, test } from './fixtures';

test('the family house page; family-only entries never reach guests', async ({ page }) => {
  await openAs(page, 'lea');
  await page.locator('a.house-card', { hasText: 'Infos pratiques' }).click();
  await expect(page.getByRole('heading', { name: 'La maison', exact: true })).toBeVisible();
  // Sections start folded and say how many entries they hold.
  await expect(page.getByText('Code du Wi-Fi')).toBeHidden();
  await page.locator('summary', { hasText: 'Dans la maison' }).click();
  await expect(page.getByText('Code du Wi-Fi')).toBeVisible();
  await page.locator('summary', { hasText: 'Où manger' }).click();
  await expect(page.getByRole('link', { name: 'Appeler 05 00 00 00 05' })).toHaveAttribute('href', 'tel:0500000005');
  expect(await page.getByRole('link', { name: 'Itinéraire' }).first().getAttribute('href')).toContain('google');

  // Adding from inside a section presets its category, then comes back with it open.
  await page.locator('details[data-section="reco-manger"]').getByRole('button', { name: 'Ajouter un bon plan ici' }).click();
  await expect(page.getByLabel('Rubrique')).toHaveValue('manger');
  await page.getByLabel('Titre').fill('Pizzeria de la place');
  await page.getByLabel('Pourquoi on aime').fill('Les enfants adorent.');
  await page.getByLabel('Téléphone (facultatif)').fill('05 00 00 00 07');
  await page.getByLabel('Adresse (facultatif)').fill('Place de l’église, commune');
  await page.getByLabel('Famille seulement').check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.locator('details[data-section="reco-manger"]')).toHaveAttribute('open', '');
  const entry = page.locator('.guide-entry', { hasText: 'Pizzeria de la place' });
  await expect(entry.getByText('Famille', { exact: true })).toBeVisible();
  await expect(entry.getByText('Ajouté par Léa')).toBeVisible();

  await entry.getByRole('button', { name: 'Modifier Pizzeria de la place' }).click();
  await page.getByLabel('Titre').fill('Pizzeria du village');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Pizzeria du village')).toBeVisible();

  // Guest preview and public link hide family-only entries and the family's tools.
  // The guests' guide is reached from the bottom of La maison.
  await page.getByRole('link', { name: /Pour les invités/ }).click();
  await page.getByRole('button', { name: 'Voir comme un invité' }).click();
  await expect(page.getByRole('heading', { name: 'Bienvenue au Bousquet' })).toBeVisible();
  await page.locator('summary', { hasText: 'Où manger' }).click();
  await expect(page.getByText('L’auberge du village')).toBeVisible();
  for (const t of ['Pizzeria du village', 'Code du Wi-Fi', 'Ferme pédagogique', 'Ajouté par']) {
    await expect(page.getByText(t), t).toHaveCount(0);
  }
  // The guest page is chosen when the app starts: open the link as a fresh visit.
  await page.goto('/#/livret/33333333-3333-4333-8333-333333333333');
  await page.reload();
  await page.locator('summary', { hasText: 'Où manger' }).click();
  await expect(page.getByText('L’auberge du village')).toBeVisible();
  for (const t of ['Pizzeria du village', 'Code du Wi-Fi', 'Ajouté par', 'Modifier']) {
    await expect(page.getByText(t), t).toHaveCount(0);
  }
  await expectNoOverflow(page);
});
