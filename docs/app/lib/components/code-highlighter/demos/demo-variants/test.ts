import path from 'node:path';
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// The standalone demo route, derived from this file's location under `app`.
const route = path
  .dirname(import.meta.filename)
  .split('/app')
  .pop()!;

/**
 * Waits for every demo on the page to swap its loading fallback for its content.
 * The preview remounts, losing its state, when that happens, and the tabs stay
 * disabled until then.
 */
async function waitForDemoContent(page: Page) {
  await expect(
    page.locator('[role="tab"][aria-disabled="true"], [role="tab"][disabled]'),
  ).toHaveCount(0, { timeout: 15000 });
}

test('code highlighter with multiple variants', { tag: '@screenshot' }, async ({ page }) => {
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  await waitForDemoContent(page);

  await page.getByRole('button', { name: 'More actions' }).first().click();
  await expect(page.getByRole('menu')).toBeVisible();
  // Wait for the menu open animation to settle.
  await page.waitForTimeout(300);

  await page
    .locator('.demo-component')
    .first()
    /* file://./../../../../../../public/lib/components/code-highlighter/demos/demo-variants.png */
    .screenshot({ path: `public/${route}.png` });
});

test('demo-variants swaps between variants', async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));

  await page.goto(route);
  const demo = page.locator('.demo-component').first();

  await expect(demo).toContainText('styles.root', { timeout: 15000 });
  // The Tailwind source is only shown once swapped (guards a trivial pass).
  await expect(demo).not.toContainText('bg-red-500');
  await waitForDemoContent(page);

  // Swapping to Tailwind exercises the residual-fallback decode path.
  await demo.getByText('CSS Modules', { exact: true }).click();
  await page.getByRole('option', { name: 'Tailwind' }).click();
  await expect(demo).toContainText('bg-red-500', { timeout: 15000 });

  // A working demo mounts and renders its content without throwing.
  expect(pageErrors, 'the demo should mount without uncaught errors').toEqual([]);
});
