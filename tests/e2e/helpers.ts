import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** Plays through whatever lesson or review is on screen, answering correctly. */
export async function playSession(page: Page, opts: { wrongOnce?: boolean } = {}) {
  let wrong = !!opts.wrongOnce;
  const done = page.getByRole('heading', { name: /Seeds planted!|All watered!/ });
  const gotIt = page.getByRole('button', { name: 'Got it' });
  const correct = page.locator('[data-correct]:not(:disabled)');
  const cont = page.getByRole('button', { name: 'Continue' });
  const typed = page.locator('#romaji:enabled');
  const tiles = page.getByRole('group', { name: 'Tiles' });
  const quick = { timeout: 1500 };
  const expected = () => page.locator('section.question').getAttribute('data-answer', quick);
  for (let guard = 0; guard < 300; guard++) {
    await expect(gotIt.or(correct).or(cont).or(done).or(typed).or(tiles).first()).toBeVisible();
    if (await done.isVisible()) return;
    // Every answer waits for Continue; clicks are best-effort in case the screen changes under us.
    if (await gotIt.isVisible()) await gotIt.click(quick).catch(() => {});
    else if (await cont.isVisible()) await cont.click(quick).catch(() => {});
    else if (await typed.isVisible()) {
      await typed.fill((await expected().catch(() => null)) ?? '', quick).catch(() => {});
      await typed.press('Enter', quick).catch(() => {});
      await page.waitForTimeout(1300);
    } else if (await tiles.isVisible() && (await tiles.locator('button:enabled').count()) > 0) {
      const answer = JSON.parse((await expected().catch(() => null)) ?? '[]') as string[];
      for (const t of answer) await tiles.locator('button:enabled', { hasText: new RegExp(`^${t}$`) }).first().click(quick).catch(() => {});
      await page.getByRole('button', { name: 'Check' }).click(quick).catch(() => {});
      await page.waitForTimeout(1300);
    }
    else if (await correct.isVisible()) {
      if (wrong) {
        wrong = false;
        await page.locator('[aria-label=Answers] button:not([data-correct])').first().click(quick).catch(() => {});
      } else await correct.click(quick).catch(() => {});
      await page.waitForTimeout(1300);
    }
  }
  throw new Error('session did not finish');
}

/**
 * Marks every variety as already celebrated on this device, so the "new variety" dialog does not
 * cover the garden in tests that are not about it.
 */
export async function skipCelebrations(page: Page): Promise<void> {
  const ids = (JSON.parse(readFileSync(new URL('../../content/varieties.json', import.meta.url), 'utf8')) as { id: string }[]).map((v) => v.id);
  await page.addInitScript((seen) => localStorage.setItem('tomaja:seen-varieties', JSON.stringify(seen)), ids);
}

/** Opens the catalogue and expects exactly `n` hiragana to be planted (past the seed stage). */
export async function expectPlantedHiragana(page: Page, n: number): Promise<void> {
  await page.getByRole('link', { name: 'Catalogue' }).click();
  const grid = page.getByRole('grid', { name: 'Characters' });
  await expect(grid).toBeVisible();
  await expect(grid.locator('[role=gridcell][aria-label]:not([aria-label$=", Seed"])')).toHaveCount(n);
}
