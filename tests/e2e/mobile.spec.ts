import { expect, test, type Page } from '@playwright/test';
import { skipCelebrations } from './helpers';

/** Narrow phones (iPhone SE 1st gen), common Android, the default iPhone, and what Safari's bars leave of two iPhones. */
const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 375, height: 553 },
  { width: 390, height: 664 },
];

/**
 * Visible elements reaching past the screen's sides. Page scroll width is not enough: the session
 * shell clips its overflow, so a too-wide input is cut off without making the page scroll.
 */
async function expectFits(page: Page, where: string) {
  const bad = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => !el.closest('svg svg, svg > *, .sr-only') && el.getClientRects().length)
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < -1 || r.right > w + 1;
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className} ${JSON.stringify(el.getBoundingClientRect())}`);
    if (document.documentElement.scrollWidth > w) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${w}`);
    return out;
  });
  expect(bad, where).toEqual([]);
}

/** In a session the page itself must not scroll: pulling it down would refresh the app. */
async function expectPageStill(page: Page, where: string) {
  const extra = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(extra, `${where}: page scrolls`).toBeLessThanOrEqual(0);
}

/** Plants every item as grown and thirsty, so watering asks the hardest (typed, tile) questions. */
async function seedGrownGarden(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Catalogue' })).toBeVisible();
  await page.evaluate(async () => {
    const index = await (await fetch('/content/index.json')).json();
    const ids = new Set<string>(JSON.stringify(index).match(/"[hkvg]:[^"]+"/g)!.map((s) => JSON.parse(s)));
    const past = Date.now() - 40 * 86_400_000;
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('tomaja');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('items', 'readwrite');
    for (const itemId of ids)
      tx.objectStore('items').put({
        itemId,
        card: {
          stability: 20, stabilityFast: 20, difficulty: 5, dueAt: new Date(past + 20 * 86_400_000).toISOString(),
          lastReviewAt: new Date(past).toISOString(), state: 2, scheduleStatus: 'review', reps: 4, lapses: 0, scheduledDays: 20, learningStep: 0,
        },
        lastReview: past, plantedAt: past, lastRating: 'good', tomatoes: 4, ripenedAt: null,
      });
    await new Promise((res) => (tx.oncomplete = res));
    db.close();
  });
}

for (const size of SIZES) {
  test.describe(`${size.width}x${size.height} phone`, () => {
    test.use({ viewport: size });
    test.beforeEach(({ page }) => skipCelebrations(page));

    test('no screen is wider than the phone', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await seedGrownGarden(page);
      await page.reload();
      for (const tab of ['Garden', 'Catalogue', 'Basket', 'Settings']) {
        await page.getByRole('link', { name: tab }).click();
        await page.waitForTimeout(300);
        await expectFits(page, tab);
        if (tab !== 'Catalogue') continue;
        for (const t of await page.getByRole('tab').all()) {
          await t.click();
          await page.waitForTimeout(150);
          await expectFits(page, `Catalogue ${await t.textContent()}`);
          await page.locator('.catalogue .cell:not(.blank), .catalogue .line').last().click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await expectFits(page, `details in ${await t.textContent()}`);
          await page.keyboard.press('Escape');
        }
      }
    });

    test('new plant cards fit the phone', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/#/plant');
      await expect(page.getByRole('button', { name: 'Got it' })).toBeVisible();
      await page.waitForTimeout(500);
      await expectFits(page, 'new kana card');
      await expectPageStill(page, 'new kana card');
      await expect(page.getByRole('button', { name: 'Got it' })).toBeInViewport({ ratio: 1 });
      // The dock reaches the bottom edge: nothing shows below it.
      expect(await page.locator('.dock').evaluate((el) => Math.round(window.innerHeight - el.getBoundingClientRect().bottom))).toBe(0);
    });

    test('questions and the romaji box fit the phone', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await seedGrownGarden(page);
      await page.goto('/#/water');
      await page.reload();
      const question = page.locator('section.question');
      const romaji = page.locator('#romaji');
      const done = page.getByRole('heading', { name: 'All watered!' });
      let typed = 0;
      for (let i = 0; i < 80; i++) {
        await expect(question.or(done)).toBeVisible();
        if (await done.isVisible()) break;
        await expectFits(page, `question ${i}`);
        await expectPageStill(page, `question ${i}`);
        if (await romaji.isVisible()) {
          typed++;
          await expect(page.getByRole('button', { name: 'Check' })).toBeInViewport({ ratio: 1 });
          // Wrong twice: covers the retry message and the feedback sheet, and waits for Continue.
          for (let n = 0; n < 2; n++) {
            await romaji.fill('zzzzzzzzzzzzzzzzzzzz');
            await romaji.press('Enter');
            await expectFits(page, `typed answer ${i}.${n}`);
          }
        } else if (await page.getByRole('group', { name: 'Tiles' }).isVisible()) {
          const tiles = page.getByRole('group', { name: 'Tiles' }).locator('button:enabled');
          while (await tiles.count()) await tiles.last().click();
          await expectFits(page, `tiles ${i}`);
          const check = page.getByRole('button', { name: 'Check' });
          await expect(check, `tiles ${i}`).toBeInViewport({ ratio: 1 });
          if (await check.isEnabled().catch(() => false)) await check.click();
        } else {
          const answers = page.locator('[aria-label=Answers] button');
          await expect(answers.last(), `choices ${i}`).toBeInViewport({ ratio: 1 });
          await page.locator('[aria-label=Answers] button:not([data-correct])').first().click();
        }
        const cont = page.getByRole('button', { name: 'Continue' });
        await expect(cont).toBeInViewport({ ratio: 1 });
        await expectFits(page, `feedback ${i}`);
        await cont.click();
        await expect(cont).toBeHidden();
      }
      await expect(done).toBeVisible();
      await expectFits(page, 'summary');
      await expectPageStill(page, 'summary');
      for (const b of await page.locator('.dock button').all()) await expect(b).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: test.info().outputPath('summary.png') });
      expect(typed).toBeGreaterThan(0);
    });
  });
}
