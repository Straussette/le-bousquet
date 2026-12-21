import { expect, expectNoOverflow, openAs, tab, test } from './fixtures';

test('the family house page; family-only entries never reach guests', async ({ page }) => {
  await openAs(page, 'lea');
  await page.locator('a.house-card').click();
  await expect(page.getByRole('heading', { name: 'La maison', exact: true })).toBeVisible();
  await expect(page.getByText('Code du Wi-Fi')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Appeler 05 00 00 00 05' })).toHaveAttribute('href', 'tel:0500000005');
  expect(await page.getByRole('link', { name: 'Itinéraire' }).first().getAttribute('href')).toContain('google');

  await page.getByRole('button', { name: 'Ajouter un bon plan' }).click();
  await page.getByLabel('Titre').fill('Pizzeria de la place');
  await page.getByLabel('Rubrique').selectOption('manger');
  await page.getByLabel('Pourquoi on aime').fill('Les enfants adorent.');
  await page.getByLabel('Téléphone (facultatif)').fill('05 00 00 00 07');
  await page.getByLabel('Adresse (facultatif)').fill('Place de l’église, commune');
  await page.getByLabel('Famille seulement').check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  const entry = page.locator('.guide-entry', { hasText: 'Pizzeria de la place' });
  await expect(entry.getByText('Famille', { exact: true })).toBeVisible();
  await expect(entry.getByText('Ajouté par Léa')).toBeVisible();

  await entry.getByRole('button', { name: 'Modifier Pizzeria de la place' }).click();
  await page.getByLabel('Titre').fill('Pizzeria du village');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Pizzeria du village')).toBeVisible();

  // Guest preview and public link hide family-only entries and the family's tools.
  await tab(page, 'Accueil').click();
  await page.getByRole('link', { name: 'Livret d’accueil' }).click();
  await expect(page.getByText('Où manger · famille seulement').first()).toBeVisible();
  await page.getByRole('button', { name: 'Voir comme un invité' }).click();
  await expect(page.getByRole('heading', { name: 'Bienvenue au Bousquet' })).toBeVisible();
  await expect(page.getByText('L’auberge du village')).toBeVisible();
  for (const t of ['Pizzeria du village', 'Code du Wi-Fi', 'Ferme pédagogique', 'Ajouté par']) {
    await expect(page.getByText(t), t).toHaveCount(0);
  }
  // The guest page is chosen when the app starts: open the link as a fresh visit.
  await page.goto('/#/livret/33333333-3333-4333-8333-333333333333');
  await page.reload();
  await expect(page.getByText('L’auberge du village')).toBeVisible();
  for (const t of ['Pizzeria du village', 'Code du Wi-Fi', 'Ajouté par', 'Modifier']) {
    await expect(page.getByText(t), t).toHaveCount(0);
  }
  await expectNoOverflow(page);
});
