import { expect, openAs, switchTo, test } from './fixtures';

test('the guest guide: edit, share, cut the link', async ({ page, context }) => {
  await openAs(page, 'lea');
  await page.locator('a.house-card', { hasText: 'Infos pratiques' }).click();
  await page.getByRole('link', { name: /Pour les invités/ }).click();
  await expect(page.getByText('Lien pour les invités')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Couper le lien' })).toHaveCount(0);
  await page.getByLabel('Position sur la carte').fill('https://maps.app.goo.gl/xyz');
  await expect(page.getByText('Position non reconnue')).toBeVisible();
  await page.getByLabel('Position sur la carte').fill('45,2341 2,0812');
  await expect(page.locator('iframe.map')).toBeAttached();
  await page.getByRole('button', { name: 'Enregistrer' }).first().click();
  // The content itself is written in La maison.
  await page.getByRole('link', { name: 'Ouvrir La maison' }).click();
  await page.getByRole('button', { name: 'Ajouter un bon plan' }).click();
  await page.getByLabel('Titre').fill('Baignade au lac');
  await page.getByLabel('Rubrique').selectOption('baignade');
  await page.getByLabel('Pourquoi on aime').fill('Plage surveillée l’été.');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Baignade au lac')).toBeVisible();
  await page.getByRole('link', { name: /Pour les invités/ }).click();
  const link = await page.getByLabel('Lien du livret').inputValue();

  // A guest sees the guide alone, without the app around it.
  const guest = await context.newPage();
  await guest.goto(new URL(link).hash ? '/' + new URL(link).hash : link);
  await expect(guest.getByText('Bienvenue au Bousquet').first()).toBeVisible();
  await guest.locator('summary', { hasText: 'Baignade et activités' }).click();
  await expect(guest.getByText('Baignade au lac')).toBeVisible();
  await guest.locator('summary', { hasText: 'Venir et arriver' }).click();
  await expect(guest.locator('.tabs')).toHaveCount(0);
  await expect(guest.locator('.demo-bar')).toHaveCount(0);
  expect(await guest.getByRole('link', { name: 'Google Maps' }).getAttribute('href')).toContain('45.2341%2C2.0812');

  await switchTo(page, 'anne');
  await page.getByRole('button', { name: 'Couper le lien' }).click();
  await page.locator('.dialog button', { hasText: 'Oui' }).click();
  await expect(page.getByRole('button', { name: 'Créer le lien' })).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('Ce lien n’est plus valable')).toBeVisible();
});
