import { chromium, expect, test, type Page } from '@playwright/test';
import { fits } from './fits';
import { person } from './person';
import { DUET_TUNES, GAP_TUNES, ROUND_TUNES, duetSong, gapSong, roundSong } from '../src/music/parts';
import type { Song } from '../src/music/types';

type Person = { say: (m: number, s: number, loud?: [number, number], wait?: number) => void; tones: number[]; sing: { on: boolean; shift: number; len: number; after: number } };
const act = (page: Page, s: object) => page.evaluate((x) => { Object.assign(window, x); }, s);
const say = (page: Page, midi: number, seconds: number) => page.evaluate(([m, s]) => (window as unknown as Person).say(m, s, undefined, .2), [midi, seconds]);
const midis = async (page: Page) => (await page.evaluate(() => (window as unknown as Person).tones)).map((hz) => Math.round(69 + 12 * Math.log2(hz / 440)));
const NAMES = ['Do', '', 'Re', '', 'Mi', 'Fa', '', 'Sol', '', 'La', '', 'Ti'], names = (n: Song['notes']) => n.map((x) => NAMES[x.midi % 12]).join(' ');
const all = (of: number, make: (i: number) => Song) => Array.from({ length: of }, (_, i) => make(i));
/** Which tune is on the screen, read from its lower or singled-out part. */
const shown = async (page: Page, from: Song[]) => { const t = (await page.locator('.staff svg[aria-label^="Staff"]').evaluateAll((l) => l.map((s) => s.getAttribute('aria-label')!.split(': ')[1]).filter((x) => x !== 'rest'))).join(' '); return from.find((s) => names(s.notes) === t)!; };
const sung = (s: Song, change = (n: Song['notes'][0]) => n.midi) => s.notes.map((n) => [change(n), n.start, n.len]);
const PURE: Record<string, number> = { Sol: 67.02, 'High Do': 72, Mi: 63.86, Fa: 64.98, La: 68.84 };

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  const lesson = (title: string, id: string, run: (page: Page, shot: (n: string) => Promise<unknown>, button: (n: string) => ReturnType<Page['getByRole']>) => Promise<void>) => test(`${title} on ${name}`, async ({ baseURL }) => {
    test.setTimeout(120000);
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    const shot = async (n: string) => { await page.screenshot({ path: `test-results/${name}-T-${id}-${n}.png` }); await fits(page, n); };
    await page.goto('/'); await page.getByRole('link', { name: 'Lessons' }).click(); await page.locator(`a[href="#/lessons/${id}/learn"]`).click(); await expect(page.getByRole('button', { name: 'Back to lessons' })).toBeVisible(); await act(page, { bpm: 76 });
    await run(page, shot, (n) => page.getByRole('button', { name: n, exact: true }));
    await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(page.getByRole('region', { name: '4. Part singer' })).toContainText('1 of 5 passed'); expect(errors).toEqual([]); await browser.close();
  });

  lesson('pure tuning', 'tuning', async (page, shot, button) => {
    const status = page.getByRole('status'), bend = page.getByRole('slider', { name: 'Bend' });
    await button('Play').click(); await expect(status).toHaveText('Fast wobble'); await shot('1'); await bend.focus(); for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft'); await expect(status).toHaveText('Slow wobble'); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft'); await expect(status).toHaveText('Locked'); await button('Mi').click(); await expect(status).toHaveText('Fast wobble'); await button('Pause').click();
    await button('Next').click(); await button('Mi').click(); await button('Sing').click(); await page.waitForTimeout(600); await say(page, PURE.Mi, 5); await expect(status).toHaveText('Locked', { timeout: 6000 }); await shot('2'); await expect(status).toHaveText('Locked'); await button('Stop').click(); await expect(status).toHaveText('\u00a0');
    await button('Next').click(); await button('Sing').click(); await expect(status).toHaveText('Hold', { timeout: 5000 }); await say(page, 67.45, 4); await expect(status).toHaveText('A little high', { timeout: 7000 }); await shot('3');
    // Through speakers, Do reaches the microphone.
    await page.evaluate(() => { (window as unknown as Person).sing = { on: true, shift: 0, len: 9, after: 0 }; }); await button('Sing').click(); await expect(status).toContainText('Use headphones.', { timeout: 9000 }); await shot('4'); await page.evaluate(() => { (window as unknown as Person).sing.on = false; }); await page.waitForTimeout(3500);
    await button('Challenge').click();
    for (let i = 0; i < 5; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i), { timeout: 9000 }); await expect(status).toHaveText('Hold', { timeout: 6000 }); await say(page, PURE[(await page.locator('.asked').textContent())!] - (i ? 0 : 1), 4); if (i === 1) await shot('5'); }
    await expect(page.getByRole('heading', { name: 'Passed, 4 of 5' })).toBeVisible({ timeout: 9000 }); await expect(page.getByRole('list', { name: 'Result' })).toHaveText('Sol over DoToo low');
  });

  lesson('rounds', 'rounds', async (page, shot, button) => {
    const at = page.getByRole('slider', { name: 'Position' }), beat = async () => Number(await at.getAttribute('aria-valuenow')), status = page.getByRole('status');
    await at.focus(); for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight'); const before = (await midis(page)).length; await button('Play').click(); await page.waitForTimeout(300); const one = (await midis(page)).length - before; await shot('1');
    // Adding the second voice carries on from the same place.
    await button('Two voices').click(); await page.waitForTimeout(300); expect((await midis(page)).length - before - one).toBeGreaterThan(one); expect(await beat()).toBeGreaterThanOrEqual(9); await button('Pause').click();
    const lead = all(ROUND_TUNES, (i) => roundSong(i, 'high', true)), second = all(ROUND_TUNES, (i) => roundSong(i, 'high'));
    await button('Next').click(); await act(page, { tune: sung(await shown(page, lead)) }); await button('Sing').click(); await expect(status).toHaveText('Kept your place', { timeout: 35000 }); await shot('2');
    await button('Next').click(); await act(page, { tune: sung(await shown(page, second)) }); await button('Sing').click(); await expect(status).toHaveText('Wait', { timeout: 9000 }); await shot('3'); await expect(status).toHaveText('4', { timeout: 9000 }); await expect(status).toHaveText('Sing'); await expect(status).toHaveText('Kept your place', { timeout: 30000 });
    await button('Challenge').click(); await expect(page.getByText('Count two bars, then come in.')).toBeVisible(); await shot('4'); const s = await shown(page, second); await act(page, { tune: sung(s).map(([m, b, l]) => [m, b + 1, l]) }); await button('Sing').click();
    await expect(page.getByRole('list', { name: 'Result' })).toContainText('EntryLate', { timeout: 35000 }); await shot('5');
    await button('Try again').click();
    await act(page, { tune: sung(await shown(page, second)) }); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 5 of 5' })).toBeVisible({ timeout: 35000 }); await shot('6');
  });

  lesson('thirds and sixths', 'thirds', async (page, shot, button) => {
    const status = page.getByRole('status'), third = all(GAP_TUNES, (i) => gapSong(0, i, 'high')), sixth = all(GAP_TUNES, (i) => gapSong(1, i, 'high'));
    await shot('1'); await button('Sixths').click(); expect(await shown(page, sixth)).toBeTruthy(); await button('Play').click(); await page.waitForTimeout(3600); await shot('1b'); await button('Pause').click();
    const kind = async () => { await page.waitForTimeout(120); const t = (await midis(page)).slice(-4); expect([t[0], t[1]]).toEqual([t[2], t[3]]); return t[1] - t[0] > 6 ? 1 : 0; }, GAPS = ['Third', 'Sixth'];
    await button('Next').click(); await button('Hear it').click(); await button(GAPS[await kind()]).click(); await expect(status).toContainText('Right.'); await shot('2');
    await button('Next').click(); await button('Thirds').click(); const s = await shown(page, third); await act(page, { tune: sung(s, (n) => (n.id === 'n1' ? n.midi + 5 : n.midi)) }); await button('Sing').click(); await expect(status).toContainText('sung as', { timeout: 30000 }); await shot('3');
    await button('Challenge').click(); for (let i = 0; i < 6; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); const k = await kind(); if (!i) await shot('4'); await button(GAPS[i ? k : 1 - k]).click(); }
    for (const [i, from] of [third, sixth].entries()) { await expect(page.getByText(`Sing the lower part, in ${i ? 'sixths' : 'thirds'}.`)).toBeVisible({ timeout: 30000 }); await act(page, { tune: sung(await shown(page, from)) }); if (i) await shot('5'); await button('Sing').click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible({ timeout: 30000 });
  });

  lesson('bass clef', 'bass', async (page, shot, button) => {
    const big = page.locator('.big'), status = page.getByRole('status'), letter = async () => { const [, kind, n] = (await page.getByRole('img', { name: /^A note on/ }).getAttribute('aria-label'))!.match(/(line|space) (\d)/)!; return 'GABCDEFGA'[(Number(n) - 1) * 2 + (kind === 'space' ? 1 : 0)]; };
    await expect(big).toHaveText('F'); await page.getByRole('slider').focus(); await page.keyboard.press('ArrowDown'); await expect(big).toHaveText('E'); expect((await midis(page)).at(-1)).toBe(52); await shot('1');
    await button('Next').click(); await expect(big).toHaveText('Middle C'); await shot('2'); const box = (await page.getByRole('slider').boundingBox())!; await page.mouse.click(box.x + box.width * .6, box.y + box.height * .7); await expect(page.locator('.reading')).toContainText('Bass clef'); await shot('2b');
    await button('Next').click(); const l = await letter(); await button(l === 'A' ? 'B' : 'A').click(); await expect(status).toContainText('Not'); await button(l).click(); await expect(status).toHaveText(`Right, ${l}`); await shot('3');
    await button('Challenge').click(); for (let i = 0; i < 12; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); const l = await letter(); if (!i) await shot('4'); await button(i ? l : l === 'A' ? 'B' : 'A').click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 11 of 12' })).toBeVisible();
  });

  lesson('independence', 'own', async (page, shot, button) => {
    const status = page.getByRole('status'), duets = all(DUET_TUNES, (i) => duetSong(i, 'high')), s = await shown(page, duets);
    await button('Your part').click(); await button('Play').click(); await page.waitForTimeout(3600); expect((await midis(page)).slice(-s.notes.length)).toEqual(s.notes.map((n) => n.midi)); await shot('1'); await button('Pause').click();
    await button('Next').click(); expect((await shown(page, duets)).id).toBe(s.id); await expect(page.locator('.theirs')).toHaveCount(0); await act(page, { tune: sung(s) }); await button('Sing').click(); await expect(status).toHaveText('Every note right', { timeout: 30000 }); await shot('2');
    await button('Next').click(); const heard = (await midis(page)).length; await button('Sing').click(); await expect(status).toHaveText('You kept your part', { timeout: 30000 }); expect((await midis(page)).slice(heard + 1)).toEqual(s.others![0].notes.map((n) => n.midi)); await shot('3');
    await button('Challenge').click(); await expect(page.getByText('Sing the lower part.')).toBeVisible(); await shot('4'); await act(page, { tune: sung(await shown(page, duets)) }); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 5 of 5' })).toBeVisible({ timeout: 30000 }); await expect(page.getByRole('list', { name: 'Result' })).toContainText('Own partKept'); await shot('5');
  });
}
