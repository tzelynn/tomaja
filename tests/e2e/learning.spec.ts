import { expect, test } from '@playwright/test';
import { playSession, skipCelebrations } from './helpers';

const T0 = new Date('2026-11-16T09:00:00');

test('first lesson within two taps, progress persists, reviews come due', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/') && apiCalls.push(r.url()));
  await page.clock.install({ time: T0 });
  await page.goto('/');

  // Tap 1 starts the first lesson.
  await page.getByRole('button', { name: 'Plant your first seeds' }).click();
  await expect(page.getByText('New hiragana')).toBeVisible();
  await expect(page.locator('h2[lang=ja]')).toHaveText('あ');

  await playSession(page, { wrongOnce: true });
  await expect(page.getByText(/\+\d+ tomatoes/)).toBeVisible();
  await page.getByRole('button', { name: /Back to the garden/ }).click();

  // The first lesson earns the first variety, celebrated once and then growing in the patch.
  await expect(page.getByRole('dialog', { name: 'Cherry' })).toBeVisible();
  await page.getByRole('button', { name: 'Add to my patch' }).click();
  await expect(page.getByRole('button', { name: 'Cherry, harvested' })).toBeVisible();

  // Reload: the plants are still there, and the celebration does not repeat.
  await page.reload();
  await expect(page.getByRole('heading', { name: /Hiragana 5\/46/ })).toBeVisible();
  await expect(page.getByLabel(/^\d+ tomatoes$/)).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Cherry' })).toBeHidden();

  // A week later the plants are thirsty and can be watered.
  await page.clock.setSystemTime(new Date(T0.getTime() + 7 * 86_400_000));
  await page.reload();
  await page.getByRole('button', { name: /Water \d+ plants?/ }).click();
  await playSession(page);
  await expect(page.getByText(/remembered/)).toBeVisible();

  // Studying as a guest never touches the API (spec §10.6).
  expect(apiCalls).toEqual([]);
});

test('every screen renders and the catalogue opens details', async ({ page }) => {
  await page.goto('/');
  for (const tab of ['Catalogue', 'Basket', 'Settings', 'Garden']) {
    await page.getByRole('link', { name: tab }).click();
  }
  await page.getByRole('link', { name: 'Catalogue' }).click();
  await page.getByRole('gridcell', { name: /^あ a/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Plant label')).toBeVisible();
});

test('can choose between planting and watering anytime, even when nothing is due', async ({ page }) => {
  await skipCelebrations(page);
  await page.clock.install({ time: T0 });
  await page.goto('/');

  // Plant the first packet so there are 5 plants (none due until tomorrow).
  await page.getByRole('button', { name: 'Plant your first seeds' }).click();
  await playSession(page);

  // End-of-round summary offers planting, watering, and returning to the garden.
  await expect(page.getByRole('button', { name: 'Plant another packet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Water your garden' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the garden', exact: true }).click();

  // Garden shows both choices even with 0 due items.
  await expect(page.getByRole('button', { name: 'Plant new seeds' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Water your garden' })).toBeVisible();
  const tomatoesBefore = await page.getByLabel(/^\d+ tomatoes$/).getAttribute('aria-label');

  // Extra watering runs a full practice session without grinding tomatoes.
  await page.getByRole('button', { name: 'Water your garden' }).click();
  await expect(page.getByText('Extra watering — just for practice')).toBeVisible();
  await playSession(page);
  await expect(page.getByRole('heading', { name: 'All watered!' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plant new seeds' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Water again' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the garden', exact: true }).click();
  await expect(page.getByLabel(/^\d+ tomatoes$/)).toHaveAttribute('aria-label', tomatoesBefore!);
});

test('garden bars grow from where they were last seen once scrolled into view', async ({ page }) => {
  await skipCelebrations(page);
  await page.goto('/');
  const bed = page.getByRole('link', { name: /^Hiragana \d+\/46/ });
  /** Total width of the bed's stage segments, in percent of the bar. */
  const filled = () => bed.locator('.bar span').evaluateAll((els) => els.reduce((n, el) => n + parseFloat((el as HTMLElement).style.width || '0'), 0));
  await bed.scrollIntoViewIfNeeded();
  expect(await filled()).toBe(0);

  await page.getByRole('button', { name: 'Plant your first seeds' }).click();
  await playSession(page);
  await page.getByRole('button', { name: /Back to the garden/ }).click();

  // Below the fold on a phone, the bar still shows what was seen before the lesson…
  await expect(page.getByRole('heading', { name: 'Hiragana 5/46' })).toBeAttached();
  expect(await bed.isVisible() && (await bed.boundingBox())!.y > page.viewportSize()!.height).toBe(true);
  expect(await filled()).toBe(0);
  // …and grows to the new counts once it comes into view.
  await bed.scrollIntoViewIfNeeded();
  await expect.poll(filled).toBeCloseTo((5 / 46) * 100, 1);
});
