import { expect, expectNoOverflow, openAs, switchTo, tab, test } from './fixtures';

test('recurring bills, receipts and invitations', async ({ page }) => {
  await openAs(page, 'anne');
  await tab(page, 'Dépenses').click();
  await expect(page.getByText('Factures à saisir')).toBeVisible();
  const due = page.locator('.card.warn li');
  const before = await due.count();

  // The EDF bill comes prefilled but for the amount.
  await due.filter({ hasText: 'EDF' }).first().click();
  await expect(page.getByText('Facture « EDF » pour')).toBeVisible();
  await expect(page.getByLabel('Quoi ?')).toHaveValue('EDF');
  await page.getByLabel('Montant (€)').fill('142,30');
  await page.locator('input[type=file]').setInputFiles({ name: 'facture-edf.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(page.getByText('envoyé à l’enregistrement')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('📎 1')).toBeVisible();
  await expect(due).toHaveCount(before - 1);

  // A receipt on an existing expense is sent right away.
  await page.getByText('Ramonage').click();
  await page.locator('input[type=file]').setInputFiles({ name: 'ticket.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) });
  await expect(page.getByText('📎 ticket.jpg')).toBeVisible();

  // Léa sees Anne's receipt but cannot attach to her expense; she can to her own.
  await switchTo(page, 'lea');
  await tab(page, 'Dépenses').click();
  await page.locator('.row-link', { hasText: '142,30' }).click();
  await expect(page.getByText('📎 facture-edf.pdf')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Joindre un fichier' })).toHaveCount(0);
  await tab(page, 'Dépenses').click();
  await page.getByText('Courses au marché de Treignac').click();
  await expect(page.getByRole('button', { name: 'Joindre un fichier' })).toBeVisible();

  // Anne renews an invitation link and adds a recurring charge.
  await switchTo(page, 'anne');
  await tab(page, 'Accueil').click();
  await page.getByRole('link', { name: /^Réglages/ }).click();
  const link = await page.getByLabel('Lien utilisateur').inputValue();
  expect(link).toMatch(/#\/rejoindre\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Nouveau lien' }).nth(1).click();
  await page.locator('.dialog button', { hasText: 'Oui' }).click();
  await expect(page.getByLabel('Lien utilisateur')).not.toHaveValue(link);
  await page.getByRole('button', { name: 'Ajouter une charge' }).click();
  await page.getByLabel('Nom').last().fill('Eau (SAUR)');
  await page.getByLabel('Revient').selectOption('semestriel');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Eau (SAUR)')).toBeVisible();

  await page.goto('/#/rejoindre/22222222-2222-4222-8222-222222222222');
  await expect(page.getByText('Lien d’invitation')).toBeVisible();
  await expectNoOverflow(page);
});
