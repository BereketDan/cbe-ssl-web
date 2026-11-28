import { expect, test } from '@playwright/test';

/* Phone and tablet widths: the page itself must not scroll sideways (wide
   tables may scroll inside their own box). */
const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
];
const PAGES = ['/overview', '/employee', '/leave/requests', '/payroll', '/administration', '/settings', '/notifications', '/support'];

for (const size of SIZES) {
  test.describe(`${size.name} (${size.width}px)`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    for (const route of PAGES) {
      test(route, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, 'pixels of sideways page scroll').toBeLessThanOrEqual(1);
      });
    }
  });
}

test.describe('sign-in on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });
  test('the form fits', async ({ page }) => {
    await page.goto('/login');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeInViewport();
  });
});
