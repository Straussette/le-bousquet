import { expect, expectNoOverflow, openAs, switchTo, tab, test } from './fixtures';

test('a manager notes a stay, shares an expense and settles up', async ({ page }) => {
  await openAs(page, 'anne');
  await expect(page.getByText('Bonjour Anne')).toBeVisible();

  await tab(page, 'Calendrier').click();
  await expect(page.getByText('Venues ce mois-ci')).toBeVisible();
  await page.getByRole('link', { name: 'Je viens au Bousquet' }).click();
  await page.getByLabel('Qui vient ?').selectOption({ label: 'Pierre' });
  await page.getByLabel('Plus').click();
  await page.getByLabel('Un mot (facultatif)').fill('On ferme la maison pour l’hiver');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('On ferme la maison pour l’hiver')).toBeVisible();

  await tab(page, 'Dépenses').click();
  await page.getByRole('link', { name: 'J’ajoute une dépense' }).click();
  await page.getByLabel('Quoi ?').fill('Plombier');
  await page.getByLabel('Montant (€)').fill('300');
  await page.getByRole('button', { name: 'À la carte' }).click();
  await page.getByRole('checkbox', { name: 'Claire' }).check();
  await page.getByLabel('Parts de Anne').fill('2');
  await expect(page.locator('.info')).toContainText('200,00');
  await expect(page.locator('.info')).toContainText('100,00');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Plombier')).toBeVisible();

  await tab(page, 'Comptes').click();
  await expect(page.getByText('Pour tout équilibrer')).toBeVisible();
  await page.locator('button', { hasText: 'C’est fait' }).first().click();
  await page.locator('.dialog button', { hasText: 'Oui' }).click();
  await expect(page.getByText('Remboursements faits')).toBeVisible();

  await tab(page, 'Accueil').click();
  await page.getByRole('link', { name: /^Réglages/ }).click();
  await expect(page.getByText('Clés de répartition')).toBeVisible();
  await expectNoOverflow(page);
});

test('a family member cannot change what others wrote', async ({ page }) => {
  await openAs(page, 'anne');
  await switchTo(page, 'lea');
  await tab(page, 'Dépenses').click();
  await expect(page.getByRole('link', { name: /^Réglages/ })).toHaveCount(0);
  await page.locator('.row-link', { hasText: '186,40' }).click();
  await expect(page.getByText('Seul son auteur ou un gestionnaire')).toBeVisible();
});

test('the tab bar fits on a phone, in light and dark mode', async ({ page }) => {
  await openAs(page);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const tabs = await page.locator('.tabs').evaluate((n) => ({
      fits: n.scrollWidth <= n.clientWidth + 1,
      last: n.lastElementChild!.getBoundingClientRect().right <= window.innerWidth,
    }));
    expect(tabs).toEqual({ fits: true, last: true });
    await expectNoOverflow(page);
  }
});
