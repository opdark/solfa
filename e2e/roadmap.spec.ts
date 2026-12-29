import { chromium, expect, test } from '@playwright/test';

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`the roadmap follows the current lesson on ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e))); const shot = (n: string) => page.screenshot({ path: `test-results/${name}-M-${n}.png` });
  const now = page.locator('main [aria-current]'), button = (n: string) => page.getByRole('button', { name: n, exact: true });
  await page.goto('/#/lessons'); await expect(now).toContainText('The staff'); await expect(page.getByRole('link', { name: /^(Learn|Challenge)/ })).toHaveCount(0); await shot('1');
  // Any lesson on the road opens with one tap, on its picture or its words.
  await expect(page.locator('.way')).toHaveCount(35); await page.locator('li', { hasText: 'Letter names' }).locator('.medal').click({ force: true }); await expect(page).toHaveURL(/letters\/learn/); await button('Next').click(); await button('Previous').click(); await button('Back to lessons').click();
  // The lesson just opened is now the current one, and on screen.
  await expect(now).toContainText('Letter names'); await expect(now).toBeInViewport({ ratio: 1 }); await shot('2');
  // The road runs to the last stage, and every lesson on it opens.
  await expect(page.locator('main li a')).toHaveCount(30);
  await page.getByText('Voice leading').scrollIntoViewIfNeeded(); await page.locator('main').evaluate((m) => { m.scrollTop = m.scrollHeight; }); await expect(page.getByText('Record and balance')).toBeInViewport(); await shot('3');
  await button('List').click(); await expect(page.getByRole('region')).toHaveCount(6); await expect(now).toContainText('Letter names'); await expect(now).toBeInViewport({ ratio: 1 }); await expect(page.getByRole('link', { name: /^Learn/ })).toHaveCount(30); await shot('4');
  expect(await page.evaluate(() => [...document.querySelectorAll('main')].every((m) => m.scrollWidth <= m.clientWidth))).toBe(true);
  // Remembered, and Today offers the same lesson.
  await page.waitForTimeout(200); await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(button('Roadmap')).toBeVisible(); await expect(now).toContainText('Letter names');
  await button('Home').click(); await page.getByRole('link', { name: 'Today' }).click(); await expect(page.getByText('Learn: Letter names')).toBeVisible();
  // Passing moves it on.
  await page.evaluate(() => new Promise<void>((ok) => { const o = indexedDB.open('solfa'); o.onsuccess = () => { const t = o.result.transaction(['lessons'], 'readwrite'), s = t.objectStore('lessons'); for (const id of ['staff', 'seven', 'beat', 'letters', 'scale']) s.put({ id, page: 2, learned: true, best: id === 'scale' ? 5 : 12, of: 12, passed: id !== 'scale' }); t.oncomplete = () => { o.result.close(); ok(); }; }; }));
  await page.reload(); await button('Home').click(); await page.getByRole('link', { name: 'Lessons' }).click(); await button('Roadmap').click(); await expect(now).toContainText('The scale in tune'); await expect(now).toBeInViewport({ ratio: 1 }); await expect(page.locator('.way.done')).toHaveCount(4); await expect(now.getByRole('link')).toHaveAttribute('href', '#/lessons/scale/challenge'); await shot('5');
  await page.locator('main').evaluate((m) => { m.scrollTop = 0; }); await shot('6');
  expect(errors).toEqual([]); await browser.close();
});
