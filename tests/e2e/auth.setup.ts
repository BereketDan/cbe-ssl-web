import { expect, test as setup } from '@playwright/test';
import { signIn } from './helpers';

/* Signs in once; the other browser tests start from this saved sign-in. */
setup('sign in', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/overview$/);
  await page.context().storageState({ path: 'tests/e2e/.auth/user.json' });
});
