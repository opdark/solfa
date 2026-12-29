import { chromium, expect, test } from '@playwright/test';
import { person } from './person';

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 568 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`plays faster on ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(person);
  const button = (n: string) => page.getByRole('button', { name: n, exact: true }), at = page.getByRole('slider', { name: 'Position' });
  /** Seconds for the line to go from beat 2 to beat 10. */
  const time = () => page.evaluate(() => new Promise<number>((done) => { const s = document.querySelector('[role=slider]')!; let from = 0; const look = () => { const b = Number(s.getAttribute('aria-valuenow')); if (!from && b >= 2) from = performance.now(); if (b >= 10) done((performance.now() - from) / 1000); else requestAnimationFrame(look); }; look(); }));
  const tones = () => page.evaluate(() => (window as unknown as { tones: number[] }).tones.map(Math.round));
  await page.goto('/#/song/lib-buns'); const once = { 1: 0, 1.5: 0, 2: 0 }, heard: number[][] = [];
  for (const speed of [1, 1.5, 2] as const) {
    await expect(button(`Speed ${speed}x`)).toBeVisible(); const before = (await tones()).length; await button('Play').click(); once[speed] = await time(); heard.push((await tones()).slice(before)); await button('Pause').click();
    // The words under the note stay on one line, clear of the buttons.
    expect(await page.locator('.playing .reading').evaluate((r) => { const t = document.createRange(); t.selectNodeContents(r.querySelector('.muted')!); const a = t.getBoundingClientRect(), b = r.getBoundingClientRect(); return a.height < 30 && a.left >= b.left && a.right <= b.right; })).toBe(true);
    if (speed === 2) await page.screenshot({ path: `test-results/${name}-P-1.png` }); else await button(`Speed ${speed}x`).click(); await button('Back to start').click();
  }
  expect(once[1] / once[1.5]).toBeGreaterThan(1.38); expect(once[1] / once[1.5]).toBeLessThan(1.62); expect(once[1] / once[2]).toBeGreaterThan(1.85); expect(once[1] / once[2]).toBeLessThan(2.15);
  // The same notes at every speed.
  expect(heard[0].length).toBeGreaterThan(5); expect(heard[1]).toEqual(heard[0]); expect(heard[2]).toEqual(heard[0]);
  // Changed while playing, it carries on from the same place.
  await button('Play').click(); await expect.poll(async () => Number(await at.getAttribute('aria-valuenow')), { timeout: 9000 }).toBeGreaterThanOrEqual(5); await button('Speed 2x').click(); await expect(button('Pause')).toBeVisible(); expect(Number(await at.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(5); await button('Speed 1x').click(); await button('Pause').click();
  await page.reload(); await expect(button('Speed 1.5x')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); expect(errors).toEqual([]); await browser.close();
});
