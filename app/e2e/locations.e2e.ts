import { expect, openAs, switchTo, tab, test } from './fixtures';

test('managers record a rental and its rent; others cannot', async ({ page }) => {
  await openAs(page, 'anne');
  await tab(page, 'Calendrier').click();
  await expect(page.getByText('Location : Famille Martin')).toBeVisible();

  await page.getByRole('link', { name: 'Ajouter une location' }).click();
  await page.getByRole('textbox', { name: 'Locataires' }).fill('Famille Durand');
  await page.getByLabel('Plus').click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByText('Location : Famille Durand').click();
  await page.getByRole('link', { name: 'Enregistrer le loyer reçu' }).click();
  await expect(page.getByText('Nouvelle recette')).toBeVisible();
  await expect(page.getByLabel('Quoi ?')).toHaveValue('Loyer Famille Durand');
  await page.getByLabel('Montant (€)').fill('600');
  await expect(page.getByText('Chacun reçoit :')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('+600,00 €')).toBeVisible();
  await tab(page, 'Comptes').click();
  await expect(page.getByText('loyers : a encaissé').first()).toBeVisible();

  await switchTo(page, 'lea');
  await tab(page, 'Calendrier').click();
  await expect(page.getByRole('link', { name: 'Ajouter une location' })).toHaveCount(0);
  await expect(page.locator('a.row-link', { hasText: 'Famille Martin' })).toHaveCount(0);
  await tab(page, 'Dépenses').click();
  await page.getByRole('link', { name: 'J’ajoute une dépense' }).click();
  await expect(page.getByRole('button', { name: /Recette/ })).toHaveCount(0);
});
