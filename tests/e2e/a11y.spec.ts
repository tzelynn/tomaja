import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

for (const colorScheme of ['light', 'dark'] as const) {
  for (const route of ['/', '/#/catalogue', '/#/basket', '/#/settings', '/#/plant', '/#/water']) {
    test(`no axe violations on ${route} (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme });
      await page.goto(route);
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      await page.waitForTimeout(1200);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
}

test('the appearance setting overrides the system theme and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/#/settings');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');

  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1c1820');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();

  // Auto follows the system again, including live changes.
  await page.getByRole('radio', { name: 'Auto' }).check();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

/** Completes an active planting or watering session using only the keyboard. */
async function playSessionWithKeyboard(page: Page): Promise<{ sawTiles: boolean }> {
  let sawTiles = false;
  const done = page.getByRole('heading', { name: /Seeds planted!|All watered!/ });
  const gotIt = page.getByRole('button', { name: 'Got it' });
  const correct = page.locator('[data-correct]:not(:disabled)');
  const cont = page.getByRole('button', { name: 'Continue' });
  const typed = page.locator('#romaji:enabled');
  const tiles = page.getByRole('group', { name: 'Tiles' });
  const quick = { timeout: 1500 };

  for (let guard = 0; guard < 300; guard++) {
    await expect(gotIt.or(correct).or(cont).or(done).or(typed).or(tiles).first()).toBeVisible();
    if (await done.isVisible()) return { sawTiles };
    if (await gotIt.isVisible()) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(120);
    } else if (await cont.isVisible()) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(120);
    } else if (await typed.isVisible()) {
      const answer = await page.locator('section.question').getAttribute('data-answer', quick).catch(() => null);
      if (answer) {
        await page.keyboard.type(answer);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(150);
      }
    } else if (await tiles.isVisible() && (await tiles.locator('button:enabled').count()) > 0) {
      sawTiles = true;
      const answer = JSON.parse((await page.locator('section.question').getAttribute('data-answer', quick).catch(() => null)) ?? '[]') as string[];
      const pool = await tiles.locator('button').evaluateAll((els) =>
        els.map((el) => ({ text: (el.textContent ?? '').trim(), key: el.getAttribute('data-key') ?? '' })),
      );
      // Pick tiles with number keys, test Backspace undo on the first tile, then re-pick and submit with Enter.
      const used = new Set<number>();
      let testedUndo = false;
      for (const token of answer) {
        const idx = pool.findIndex((p, i) => !used.has(i) && p.text === token);
        if (idx < 0 || !pool[idx].key) continue;
        await page.keyboard.press(pool[idx].key);
        if (!testedUndo) {
          testedUndo = true;
          await page.keyboard.press('Backspace');
          await page.keyboard.press(pool[idx].key);
        }
        used.add(idx);
      }
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
    } else if (await correct.isVisible()) {
      const idx = await page.locator('[aria-label=Answers] button').evaluateAll((els) => els.findIndex((e) => e.hasAttribute('data-correct')));
      if (idx >= 0) {
        await page.keyboard.press(String(idx + 1));
        await page.waitForTimeout(150);
      }
    }
  }
  throw new Error('keyboard session did not finish');
}

test('the entire game can be played with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  const plant = page.getByRole('button', { name: 'Plant your first seeds' });
  await expect(plant).toBeVisible();

  // Tab navigation via single-key shortcuts.
  await page.keyboard.press('c');
  await expect(page.getByRole('heading', { name: 'Seed catalogue' })).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.getByRole('tab', { name: 'カタカナ' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('b');
  await expect(page.getByRole('heading', { name: 'Basket' })).toBeVisible();
  await page.keyboard.press('s');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('g');
  await expect(plant).toBeVisible();

  // Start lesson via keyboard Tab + Enter.
  for (let i = 0; i < 6 && !(await plant.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(plant).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Got it' })).toBeVisible();

  // Complete packet 1 (hiragana あ–お) entirely with the keyboard.
  await playSessionWithKeyboard(page);

  // End-of-round summary: primary action is focused, arrow keys cycle buttons, shortcuts work.
  const another = page.getByRole('button', { name: 'Plant another packet' });
  const waterBtn = page.getByRole('button', { name: 'Water your garden' });
  const backBtn = page.getByRole('button', { name: 'Back to the garden', exact: true });
  await expect(another).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(waterBtn).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(backBtn).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(waterBtn).toBeFocused();

  // Start packet 2 (か row) via shortcut 'p', then packet 3 (first vocab packet with tile-building exercises).
  await page.keyboard.press('p');
  await expect(page.getByText('New hiragana')).toBeVisible();
  await playSessionWithKeyboard(page);

  await page.keyboard.press('p');
  await expect(page.getByText('New word')).toBeVisible();
  await playSessionWithKeyboard(page);

  // Launch watering from the summary via 'w', then press Escape to return to the garden.
  await page.keyboard.press('w');
  await expect(page.getByText('Extra watering — just for practice')).toBeVisible();
  await page.keyboard.press('Escape');
  // The first lesson earned a variety: its celebration takes focus and Enter puts it away.
  await expect(page.getByRole('dialog', { name: 'Cherry' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to my patch' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Cherry' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Plant new seeds' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Water your garden' })).toBeVisible();
});
