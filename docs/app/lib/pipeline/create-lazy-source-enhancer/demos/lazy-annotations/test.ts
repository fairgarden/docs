import path from 'node:path';
import { test, expect } from '@playwright/test';

// The standalone demo route, derived from this file's location under `app`.
const route = path
  .dirname(import.meta.filename)
  .split('/app')
  .pop()!;

test('create-lazy-source-enhancer/lazy-annotations marks the TODO lines once its enhancer loads', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => pageErrors.push(error));

  await page.goto(route);
  const demo = page.locator('.demo').first();
  await expect(demo).toContainText('saveDraft', { timeout: 15000 });

  // The enhancer isn't `sync`, so it runs right after hydration, once its module loads.
  const todoLines = demo.locator('.line[data-todo]');
  await expect(todoLines).toHaveCount(2, { timeout: 15000 });
  await expect(todoLines.first()).toContainText('TODO: debounce saves');

  expect(pageErrors, 'the demo should mount without uncaught errors').toEqual([]);
});
