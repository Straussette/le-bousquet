import { expect, openAs, switchTo, tab, test } from './fixtures';

test('managers file papers, the family sees only shared ones', async ({ page, context }) => {
  await openAs(page, 'anne');
  await page.getByRole('link', { name: 'Papiers de la maison' }).click();
  await expect(page.getByText('Avis de taxe foncière')).toBeVisible();

  await page.getByRole('link', { name: 'Ajouter un papier' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'facture_couvreur_2026.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
  await expect(page.getByLabel('Nom du papier')).toHaveValue('facture couvreur 2026');
  await page.getByLabel('Catégorie').selectOption('factures');
  await page.getByLabel('Dépense liée (facultatif)').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Enregistrer' }).click();

  const [opened] = await Promise.all([context.waitForEvent('page'), page.getByText('facture couvreur 2026').click()]);
  await opened.close();

  await tab(page, 'Dépenses').click();
  await page.getByText('Taxe foncière', { exact: true }).click();
  await expect(page.getByText('Papiers liés')).toBeVisible();

  await switchTo(page, 'lea');
  await tab(page, 'Accueil').click();
  await page.getByRole('link', { name: 'Voir les papiers' }).click();
  await expect(page.getByText('Attestation d’assurance habitation')).toBeVisible();
  await expect(page.locator('.card li')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Ajouter un papier' })).toHaveCount(0);
});
