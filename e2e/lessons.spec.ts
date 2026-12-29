import { chromium, expect, test, type Page } from '@playwright/test';
import { person } from './person';

const NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'], UP = [0, 2, 4, 5, 7, 9, 11];
const midi = (hz: number) => Math.round(69 + 12 * Math.log2(hz / 440));
const tones = (page: Page) => page.evaluate(() => (window as unknown as { tones: number[] }).tones);

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  const lesson = (title: string, id: string, run: (page: Page, shot: (n: string) => Promise<unknown>, button: (n: string) => ReturnType<Page['getByRole']>) => Promise<void>) => test(`${title} on ${name}`, async ({ baseURL }) => {
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    const shot = (n: string) => page.screenshot({ path: `test-results/${name}-L-${id}-${n}.png` });
    await page.goto('/'); await page.getByRole('link', { name: 'Lessons' }).click(); await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.locator(`a[href="#/lessons/${id}/learn"]`).click();
    await run(page, shot, (n) => page.getByRole('button', { name: n, exact: true }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('main')].every((m) => m.scrollWidth <= m.clientWidth))).toBe(true);
    // Kept without saving, and the app reopens on Lessons.
    await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(page.getByRole('heading', { name: 'Lessons', exact: true })).toBeVisible();
    await expect(page.getByText('1 of 5 passed')).toBeVisible(); await shot('9-list');
    expect(errors).toEqual([]); await browser.close();
  });

  lesson('the staff', 'staff', async (page, shot, button) => {
    const pad = page.getByRole('slider', { name: 'Place on the staff' }), b = (await pad.boundingBox())!;
    await page.mouse.click(b.x + b.width * .66, b.y + b.height * .3); await expect(page.locator('.big')).toHaveText(/Line|Space/); await shot('1');
    await button('Next').click(); await expect(page.locator('.reading')).toHaveText('Line 2Do'); await shot('2');
    await button('Next').click(); await button('Climb the staff').click(); await expect(page.locator('.big')).toHaveText('Line 5', { timeout: 8000 });
    await button('Challenge').click();
    const go = async (wrong: number) => {
      for (let i = 0; i < 8; i++) {
        const ask = (await page.locator('main h2').textContent())!, m = ask.match(/(Line|Space) (\d)/);
        let step = m ? (m[1] === 'Line' ? (+m[2] - 1) * 2 : +m[2] * 2 - 1) : ask === 'Do' ? 2 : ask.includes('above') ? 3 : 1; if (i < wrong) step = (step + 2) % 9;
        const field = page.getByRole('slider', { name: 'Place the note' }); await field.press('ArrowUp'); while (Number(await field.getAttribute('aria-valuenow')) < step) await field.press('ArrowUp');
        if (i === 2) await shot('3'); await button('Place it here').click();
      }
    };
    await go(2); await expect(page.getByRole('heading', { name: 'Not yet, 6 of 8' })).toBeVisible(); await expect(page.getByRole('list', { name: 'Result' }).getByRole('listitem')).toHaveCount(2); await shot('4');
    await button('Try again').click(); await go(0); await expect(page.getByRole('heading', { name: 'Passed, 8 of 8' })).toBeVisible(); await shot('5');
    await button('Next').click(); await expect(page.getByRole('heading', { name: 'The seven notes' })).toBeVisible();
  });

  lesson('the seven notes', 'seven', async (page, shot, button) => {
    await button('Sol').click(); await expect(page.locator('.reading')).toContainText('Strong'); await shot('1'); expect(midi((await tones(page)).pop()!)).toBe(74);
    await button('Next').click(); await button('Ti').click(); await expect(page.locator('.reading')).toHaveText('TiLine 5'); await shot('2');
    await button('Next').click(); await page.evaluate(() => { (window as never as { sing: { on: boolean } }).sing.on = true; });
    await button('Mi').click(); await button('Sing').click(); await expect(page.getByRole('status')).toHaveText('Matched', { timeout: 8000 }); await shot('3');
    await button('Challenge').click();
    for (let i = 0; i < 10; i++) {
      const eye = await page.locator('main h2').textContent() === 'Name this note'; let note: number;
      if (eye) { const m = (await page.locator('.one-note').getAttribute('aria-label'))!.match(/(line|space) (\d)/)!; note = (m[1] === 'line' ? (+m[2] - 1) * 2 : +m[2] * 2 - 1) - 2; }
      else { await page.waitForTimeout(100); note = UP.indexOf(midi((await tones(page)).pop()!) - 67); }
      if (i === 1) await shot('4'); await button(NAMES[note]).click();
    }
    await expect(page.getByRole('heading', { name: 'Passed, 10 of 10' })).toBeVisible();
  });

  lesson('beat and note length', 'beat', async (page, shot, button) => {
    await button('Start').click(); await expect(page.locator('.pad')).toHaveText('Tap', { timeout: 9000 }); await page.locator('.pad').click(); await expect(page.getByRole('status')).toHaveText(/beat|Late|Early/); await shot('1');
    await button('Next').click(); await button('2 beats').click(); await button('Play').click(); await page.waitForTimeout(5200); await shot('2');
    await button('Next').click(); await shot('3'); await button('Challenge').click(); await shot('4');
    for (let i = 0; i < 4; i++) {
      await expect(page.getByRole('heading', { name: `Rhythm ${i + 1}` })).toBeVisible({ timeout: 15000 });
      const lengths = (await page.getByRole('img', { name: /Rhythm in beats/ }).getAttribute('aria-label'))!.split(': ')[1].split(', ').map(Number);
      // The last one is tapped wrongly on purpose: evenly, whatever is written.
      await page.evaluate((l) => { (window as never as { taps: number[] }).taps = l; }, i === 3 ? [1, 1, 1, 1, 1, 1, 1, 1] : lengths);
      await button('Start').click(); if (i === 0) { await page.waitForTimeout(4000); await shot('5'); }
    }
    await expect(page.getByRole('heading', { name: 'Passed, 3 of 4' })).toBeVisible({ timeout: 15000 }); await shot('6');
  });

  lesson('matching a pitch', 'pitch', async (page, shot, button) => {
    const sing = (s: object) => page.evaluate((x) => Object.assign((window as never as { sing: object }).sing, x), s);
    await button('Sing').click(); await page.waitForTimeout(300); await shot('1'); await button('Stop').click(); await button('Next').click(); await button('Low voice').click();
    await button('Next').click(); await sing({ on: true, shift: 2 }); await button('Sing').click(); await expect(page.getByRole('status')).toHaveText('Too high', { timeout: 8000 }); await shot('2');
    // An octave away is still the same note.
    await sing({ shift: 12 }); await button('Challenge').click(); await expect(page.getByRole('status')).toHaveText('Sing', { timeout: 5000 }); await shot('3');
    expect(midi((await tones(page)).pop()!)).toBe(48);
    await expect(page.getByRole('heading', { name: 'Passed, 8 of 8' })).toBeVisible({ timeout: 45000 }); await shot('4');
  });

  lesson('breath and posture', 'breath', async (page, shot, button) => {
    await button('Start').click(); await page.waitForTimeout(2500); await expect(page.locator('.lung')).toHaveText('In'); await shot('1'); await button('Stop').click();
    await button('Next').click(); await button('Next').click(); const sing = (s: object) => page.evaluate((x) => Object.assign((window as never as { sing: object }).sing, x), s);
    await sing({ on: true, len: 7, after: 1.7 }); await button('Hold a note').click(); await page.waitForTimeout(5000); await shot('2'); await expect(page.getByRole('status')).toHaveText('Steady for 8 beats', { timeout: 9000 });
    // After Do and four clicks: first let go too soon, then hold all the way.
    await sing({ after: 1.6 + 4 * 60 / 72, len: 3 }); await button('Challenge').click(); await expect(page.getByRole('heading', { name: 'Not yet, 2 of 3' })).toBeVisible({ timeout: 20000 }); await shot('3');
    await sing({ len: 6.9 }); await button('Try again').click(); await expect(page.getByRole('heading', { name: 'Passed, 3 of 3' })).toBeVisible({ timeout: 20000 });
  });
}
