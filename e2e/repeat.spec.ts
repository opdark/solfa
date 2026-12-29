import { chromium, expect, test } from '@playwright/test';
import { person } from './person';

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`plays non-stop on ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e))); await page.addInitScript(person);
  const button = (n: string) => page.getByRole('button', { name: n, exact: true }), loop = button('Play non-stop'), at = page.getByRole('slider', { name: 'Position' }), value = async () => Number(await at.getAttribute('aria-valuenow'));
  const shot = (n: string) => page.screenshot({ path: `test-results/${name}-N-${n}.png` });
  // A lesson example: one press starts it, and it comes round again from the top.
  await page.goto('/#/lessons/eighths/learn'); await button('Half beats').click(); await expect(loop).toHaveAttribute('aria-pressed', 'false'); await loop.click(); await expect(button('Pause')).toBeVisible();
  await expect.poll(value, { timeout: 12000 }).toBeGreaterThanOrEqual(3); await expect.poll(value, { timeout: 3000, intervals: [50] }).toBeLessThan(1); await expect(button('Pause')).toBeVisible(); await shot('1');
  await expect.poll(value, { timeout: 9000 }).toBeGreaterThanOrEqual(2); await button('Pause').click(); const held = await value(); await page.waitForTimeout(400); expect(await value()).toBe(held);
  // Remembered for songs too, where it can start from any point.
  await page.goto('/#/songs'); await page.locator('a[href^="#/song/"]').first().click(); await expect(loop).toHaveAttribute('aria-pressed', 'true');
  const total = Number(await at.getAttribute('aria-valuemax')), box = (await at.boundingBox())!; await at.focus(); for (let i = 0; i < total - 2; i++) await page.keyboard.press('ArrowRight'); expect(await value()).toBe(total - 2);
  await button('Play').click(); await expect.poll(value, { timeout: 5000, intervals: [50] }).toBeLessThan(2); await expect(page.locator('.reading .muted')).not.toContainText('Count'); await expect(button('Pause')).toBeVisible(); await shot('2'); expect(box.width).toBeLessThanOrEqual(viewport.width);
  // Turned off, it finishes this time through and stops at the start.
  await loop.click(); await expect(button('Pause')).toBeVisible(); await button('Pause').click(); await at.focus(); for (let i = 0; i < total; i++) await page.keyboard.press('ArrowRight'); await button('Play').click(); await expect(button('Play')).toBeVisible({ timeout: 6000 }); expect(await value()).toBe(0);
  await page.goto('/#/lessons/sight/learn'); await button('Next').click(); await expect(loop).toBeVisible(); await shot('3');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); expect(errors).toEqual([]); await browser.close();
});
