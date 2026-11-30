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

test('mobile navigation opens, moves focus and follows a link', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/overview');
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close' })).toBeFocused();
  await drawer.getByRole('link', { name: 'Employee', exact: true }).click();
  await expect(page).toHaveURL(/\/employee$/);
  await expect(drawer).toBeHidden();
});

test('reconnecting clears the offline notice', async ({ page, context }) => {
  await page.goto('/overview');
  await context.setOffline(true);
  const notice = page.getByRole('status').filter({ hasText: 'You’re offline' });
  await expect(notice).toBeVisible();
  await context.setOffline(false);
  await expect(notice).toHaveCount(0);
});
