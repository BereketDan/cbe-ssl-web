import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/* Automated accessibility audit (axe-core, WCAG 2.1 A and AA) on one page
   per module plus the sign-in screens. Fails on "serious" and "critical"
   problems; the full list for every page is attached to the HTML report
   (npm run test:report). Automated checks find roughly a third of real
   issues, so a keyboard and screen-reader pass is still needed. */
const PAGES = [
  '/overview',
  '/employee',
  '/employee/new',
  '/employee/profile',
  '/leave/requests',
  '/report',
  '/payroll',
  '/payroll/fx',
  '/administration/access',
  '/settings/preferences',
  '/settings/security',
  '/notifications',
  '/support',
  '/support/requests',
];

async function audit(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await test.info().attach(`axe ${name}`, { body: JSON.stringify(results.violations, null, 2), contentType: 'application/json' });
  const blocking = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.impact}: ${v.id} — ${v.help} (${v.nodes.length}×, e.g. ${v.nodes[0]?.target.join(' ')})`);
  expect(blocking, 'serious accessibility problems').toEqual([]);
}

test.describe('accessibility', () => {
  for (const route of PAGES) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      /* let entrance animations finish so colours are measured at rest */
      await page.waitForTimeout(800);
      await audit(page, route);
    });
  }

  test.describe('signed out', () => {
    test.use({ storageState: { cookies: [], origins: [] } });
    for (const route of ['/login', '/forgot-password']) {
      test(route, async ({ page }) => {
        await page.goto(route);
        await page.waitForTimeout(800);
        await audit(page, route);
      });
    }
  });

  test('a keyboard user can reach the main content', async ({ page }) => {
    await page.goto('/overview');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });
});
