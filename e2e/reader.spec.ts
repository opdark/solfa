import { chromium, expect, test, type Page } from '@playwright/test';
import { fits as noClash } from './fits';
import { person } from './person';
import { sightTune } from '../src/music/library';

const NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'], UP = [0, 2, 4, 5, 7, 9, 11, 12], MOVES = ['Step up', 'Step down', 'Skip up', 'Skip down'];
const midi = (hz: number) => Math.round(69 + 12 * Math.log2(hz / 440));
const tones = (page: Page) => page.evaluate(() => (window as unknown as { tones: number[] }).tones);
const act = (page: Page, s: object) => page.evaluate((x) => { Object.assign(window, x); }, s);
const say = (page: Page, m: number, s: number) => page.evaluate(([a, b]) => (window as unknown as { say: (m: number, s: number) => void }).say(a, b), [m, s]);
const placeOf = (t: string) => { const m = t.match(/(line|space) (\d)/)!; return m[1] === 'line' ? (+m[2] - 1) * 2 : +m[2] * 2 - 1; };
const kind = (d: number) => MOVES[[1, -1, 2, -2].indexOf(d)];

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  const lesson = (title: string, id: string, run: (page: Page, shot: (n: string) => Promise<unknown>, button: (n: string) => ReturnType<Page['getByRole']>) => Promise<void>, passed = 1) => test(`${title} on ${name}`, async ({ baseURL }) => {
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    const shot = (n: string) => page.screenshot({ path: `test-results/${name}-R-${id}-${n}.png` }), fits = () => noClash(page, id);
    await page.goto('/'); await page.getByRole('link', { name: 'Lessons' }).click(); await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.locator(`a[href="#/lessons/${id}/learn"]`).click(); await expect(page.getByRole('button', { name: 'Back to lessons' })).toBeVisible(); await fits();
    await run(page, shot, (n) => page.getByRole('button', { name: n, exact: true })); 
    // Best score, view and tab are kept without saving.
    await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(page.getByRole('button', { name: 'Roadmap', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: '2. Reader' })).toContainText(`${passed} of 5 passed`); await shot('9-list'); expect(errors).toEqual([]); await browser.close();
  });

  lesson('letter names', 'letters', async (page, shot, button) => {
    const pad = page.getByRole('slider', { name: 'Place on the staff' }); await expect(page.locator('.reading')).toHaveText('ASpace 2');
    await pad.press('ArrowUp'); await expect(page.locator('.big')).toHaveText('B'); await button('Next').click(); await expect(page.locator('.reading')).toHaveText('GLine 2'); await shot('1');
    await button('Next').click(); await expect(page.locator('.reading')).toHaveText('GDo'); await button('Do is F').click(); await expect(page.locator('.reading')).toHaveText('GRe'); await pad.press('ArrowUp'); await pad.press('ArrowUp'); await expect(page.locator('.reading')).toHaveText('B♭Fa'); expect(midi((await tones(page)).pop()!)).toBe(70); await shot('2');
    await button('Challenge').click(); await expect(page.getByRole('heading', { name: 'Which letter?' })).toBeVisible();
    for (let i = 0; i < 12; i++) { const s = placeOf((await page.locator('.one-note').getAttribute('aria-label'))!); if (i === 1) await shot('3'); await button('EFGABCDEF'[i < 1 ? (s + 1) % 7 : s]).click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 11 of 12' })).toBeVisible(); await shot('4');
  });

  lesson('the scale in tune', 'scale', async (page, shot, button) => {
    await button('Ti').click(); await expect(page.locator('.reading')).toHaveText('TiHalf step to High Do'); await shot('1'); await button('To High Do').click(); expect((await tones(page)).slice(-2).map(midi)).toEqual([78, 79]);
    await button('Next').click(); await button('Sing').click(); await page.waitForTimeout(1500);
    // Up and back down. Each note moves on once it is in tune.
    const path = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0], big = page.locator('.reading .big');
    for (const [i, k] of path.entries()) { await say(page, 60 + UP[k], 1.6); if (i === 3) { await page.waitForTimeout(350); await shot('2'); } if (i + 1 < path.length) await expect(big).toHaveText(path[i + 1] === 7 ? 'High Do' : NAMES[path[i + 1]], { timeout: 4000 }); await page.waitForTimeout(1100); }
    await expect(page.getByRole('status')).toHaveText('Up and down, in tune');
    await button('Next').click(); await button('La').click(); await button('Sing').click(); expect(midi((await tones(page)).pop()!)).toBe(60);
    await expect(page.getByRole('status')).toHaveText('Sing', { timeout: 6000 }); await say(page, 69, 2); await expect(page.getByRole('status')).toHaveText('In tune', { timeout: 6000 }); await shot('3');
  }, 0);

  lesson('finding notes from Do', 'scale', async (page, shot, button) => {
    await button('Next').click(); await button('Next').click(); await button('Challenge').click();
    for (let i = 0; i < 8; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i), { timeout: 9000 }); await expect(page.getByRole('status')).toHaveText('Sing', { timeout: 6000 }); const k = NAMES.indexOf((await page.locator('.asked').textContent())!); if (!i) await shot('4'); await say(page, 48 + UP[k] + (i ? 0 : 3), 2); }
    await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible({ timeout: 9000 });
  });

  lesson('eighth notes and rests', 'eighths', async (page, shot, button) => {
    await button('Half beats').click(); await button('Play').click(); const at = page.getByRole('slider', { name: 'Position' }), value = async () => Number(await at.getAttribute('aria-valuenow')); await expect.poll(value, { timeout: 9000 }).toBeGreaterThanOrEqual(1); await button('Pause').click();
    const paused = Number(await at.getAttribute('aria-valuenow')); expect(paused).toBeGreaterThan(0); await shot('1');
    // Carries on from where it was, without counting in again, and starts from any point tapped.
    await button('Play').click(); await page.waitForTimeout(350); expect(Number(await at.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(paused); await button('Pause').click();
    const b = (await at.boundingBox())!; await page.mouse.click(b.x + b.width * .8, b.y + b.height / 2); expect(Number(await at.getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(2);
    await button('Next').click(); await button('1 beat').click(); await shot('2'); await button('Next').click();
    await act(page, { taps: [1, .5, .5, 1, -1] }); await button('Start').click(); await page.waitForTimeout(4500); await shot('3'); await expect(page.getByRole('status')).toHaveText('Right', { timeout: 9000 }); await act(page, { taps: null, echo: true });
    await button('Next').click(); await button('Start').click(); await expect(page.locator('.pad')).toHaveText('Listen', { timeout: 6000 }); await expect(page.getByRole('status')).toHaveText('Right', { timeout: 14000 }); await shot('4');
    await button('Challenge').click();
    for (let i = 0; i < 4; i++) { await expect(page.getByRole('heading', { name: `Listen, then tap bar ${i + 1}` })).toBeVisible({ timeout: 16000 }); if (!i) await shot('5'); if (i === 3) await act(page, { echo: false }); await button('Start').click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 3 of 4' })).toBeVisible({ timeout: 16000 }); await expect(page.getByRole('list', { name: 'Result' })).toHaveText('Bar 4No taps');
  });

  lesson('steps and skips', 'steps', async (page, shot, button) => {
    await button('Skip down').click(); await expect(page.locator('.reading')).toContainText('Misses'); await shot('1'); await button('Next').click(); await button('Fill it in').click(); expect((await tones(page)).slice(-3).map(midi)).toEqual([67, 69, 71]);
    const heard = async () => { const [a, b] = (await tones(page)).slice(-2).map((hz) => UP.indexOf(midi(hz) - 67)); return b - a; };
    await button('Next').click(); await button('Hear it').click(); await button(kind(await heard())).click(); await expect(page.getByRole('status')).toContainText('Right.'); await shot('2'); await button('Next one').click(); await expect(button('Step up')).toBeEnabled();
    await button('Challenge').click();
    for (let i = 0; i < 10; i++) {
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); let d: number;
      if (await page.locator('main h2').textContent() === 'What do you see?') { const [a, b] = (await page.getByRole('img', { name: /^From/ }).getAttribute('aria-label'))!.split(' to ').map(placeOf); d = b - a; await shot('3'); } else { await page.waitForTimeout(100); d = await heard(); }
      await button(i < 2 ? MOVES[(MOVES.indexOf(kind(d)) + 1) % 4] : kind(d)).click();
    }
    await expect(page.getByRole('heading', { name: 'Passed, 8 of 10' })).toBeVisible(); await shot('4');
  });

  lesson('singing at sight', 'sight', async (page, shot, button) => {
    await button('Do').click(); await expect(page.locator('.big')).toHaveText('Note 2'); await shot('1');
    await button('Next').click(); await button('Think it through').click(); await expect(page.locator('.big')).toHaveText('Think'); const before = (await tones(page)).length; await page.waitForTimeout(6500); await shot('2'); expect((await tones(page)).length).toBe(before); await button('Pause').click(); await button('Check it').click(); await expect(page.locator('.big')).toHaveText('Listen');
    // Fix the dice, so the simulated singer knows the tune that will come.
    await page.evaluate(() => { Math.random = () => .4321; });
    await button('Next').click(); await button('New tune').click();
    const two = sightTune('0.4321', 2, 'high', 2); await act(page, { tune: two.notes.map((n) => [n.midi, n.start, n.len]) }); await button('Sing').click(); await expect(page.getByRole('status')).toHaveText('Every note right', { timeout: 20000 }); await shot('3');
    const four = sightTune('0.4321', 2, 'high').notes.map((n) => [n.midi, n.start, n.len]);
    // First with a long stop, then without.
    await button('Challenge').click(); await expect(page.getByText('Read it through, then sing.')).toBeVisible(); await shot('4');
    await act(page, { tune: four.map(([m, s, l]) => [m, s >= 8 ? s + 3 : s, l]) }); await button('Sing').click(); await expect(page.getByRole('heading', { name: /^Not yet/ })).toBeVisible({ timeout: 35000 }); await expect(page.getByRole('list', { name: 'Result' })).toContainText('Stopped once'); await shot('5');
    await act(page, { tune: four }); await button('Try again').click(); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 4 of 4' })).toBeVisible({ timeout: 35000 });
    await button('Next').click(); await expect(page.getByRole('heading', { name: 'Wide leaps' })).toBeVisible(); await button('Back to lessons').click(); await button('Home').click(); await page.getByRole('link', { name: 'Today' }).click(); await expect(page.getByRole('list', { name: 'Skills' })).toContainText('Note readingSecure'); await button('Home').click(); await page.getByRole('link', { name: 'Lessons' }).click(); await expect(page.getByText('1 of 5 passed')).toBeVisible(); await page.waitForTimeout(300);
  });
}
