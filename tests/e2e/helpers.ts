import { expect, type Page } from '@playwright/test';

/* Every sign-in uses its own email: wrong-password counts are kept per
   email on the server, so tests can't lock each other out. */
export const uniqueEmail = (tag: string) => `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@cbe.com.et`;

export const DEMO_CODE = '2468';

export async function submitPassword(page: Page, email: string, password: string) {
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function typeCode(page: Page, code: string) {
  await page.getByLabel('Digit 1 of 4').click();
  await page.keyboard.type(code);
}

/* the whole sign-in: password step, then the code step */
export async function signIn(page: Page, { next = '', email = uniqueEmail('e2e') } = {}) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : '/login');
  await submitPassword(page, email, 'correct-horse-1');
  await expect(page).toHaveURL(/\/verify/);
  await typeCode(page, DEMO_CODE);
}

/* page crashes and console errors (hydration, CSP blocks, React errors) */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    /* a 404 we asked for on purpose shows up as a failed resource */
    if (text.startsWith('Failed to load resource')) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}
