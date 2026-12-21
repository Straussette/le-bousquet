import { expect, test as base, type Page } from '@playwright/test';

/** Every test fails on a JavaScript error, and accepts the browser's confirm dialogs. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      context.on('page', (p) => watch(p, errors));
      context.pages().forEach((p) => watch(p, errors));
      await use(errors);
      expect(errors, 'JavaScript errors').toEqual([]);
    },
    { auto: true },
  ],
});

function watch(p: Page, errors: string[]) {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
}

export { expect };

/** Demo user, chosen before the app starts. */
export async function openAs(page: Page, who: 'anne' | 'lea' | 'claire' | 'pierre' | 'tom' = 'anne', path = '/') {
  await page.addInitScript((me) => {
    if (window !== window.top) return; // maps and other frames
    if (!sessionStorage.getItem('e2e-started')) {
      sessionStorage.setItem('e2e-started', '1');
      localStorage.clear();
      localStorage.setItem('le-bousquet-demo-me', me);
    }
  }, who);
  await page.goto(path);
}

export async function switchTo(page: Page, who: string) {
  await page.locator('.demo-bar select').selectOption(who);
}

export function tab(page: Page, name: string) {
  return page.locator('.tabs').getByRole('link', { name });
}

export async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), 'horizontal scroll').toBe(false);
}
