import { chromium, expect, test, type Page } from '@playwright/test';
import { fits } from './fits';
import { person } from './person';
import { PHRASE_TUNES, phraseTune } from '../src/music/library';

type Person = { say: (m: number, s: number, loud?: [number, number], wait?: number) => void; tones: number[] };
const act = (page: Page, s: object) => page.evaluate((x) => { Object.assign(window, x); }, s);
const say = (page: Page, notes: [number, number, [number, number]?, number?][]) => page.evaluate((n) => n.forEach((a) => (window as unknown as Person).say(...a)), notes);
const midis = async (page: Page) => (await page.evaluate(() => (window as unknown as Person).tones)).map((hz) => Math.round(69 + 12 * Math.log2(hz / 440)));
const UP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Reads a leap from its description, as a singer would from the staff. */
const leapOf = async (page: Page) => { const [, a, way, b] = (await page.getByRole('img', { name: /^From/ }).getAttribute('aria-label'))!.match(/From (.) (up|down) to (.)/)!; const from = way === 'down' && a === 'C' ? 12 : UP[a]; return [60 + from, 60 + (way === 'up' && UP[b] <= from ? UP[b] + 12 : UP[b])]; };
const tap = (page: Page) => page.getByRole('img', { name: /^Rhythm in beats/ }).getAttribute('aria-label').then((t) => t!.split(': ')[1].split(', ').map(Number));

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  const lesson = (title: string, id: string, run: (page: Page, shot: (n: string) => Promise<unknown>, button: (n: string) => ReturnType<Page['getByRole']>) => Promise<void>) => test(`${title} on ${name}`, async ({ baseURL }) => {
    test.setTimeout(120000);
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    const shot = async (n: string) => { await page.screenshot({ path: `test-results/${name}-S-${id}-${n}.png` }); await fits(page, n); };
    await page.goto('/'); await page.getByRole('link', { name: 'Lessons' }).click(); await page.locator(`a[href="#/lessons/${id}/learn"]`).click(); await expect(page.getByRole('button', { name: 'Back to lessons' })).toBeVisible();
    await run(page, shot, (n) => page.getByRole('button', { name: n, exact: true }));
    await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(page.getByRole('region', { name: '3. Melodist' })).toContainText('1 of 5 passed'); expect(errors).toEqual([]); await browser.close();
  });

  lesson('wide leaps', 'leaps', async (page, shot, button) => {
    await button('La').click(); await expect(page.locator('.reading')).toHaveText('Do to LaMisses Re, Mi, Fa, Sol'); await shot('1'); await button('Fill it in').click(); expect((await midis(page)).slice(-6)).toEqual([60, 62, 64, 65, 67, 69]);
    await button('Down to Do').click(); await expect(page.locator('.big')).toHaveText('La to Do');
    const status = page.getByRole('status'), leap = async (wrong = 0) => { await expect(status).toHaveText('Sing both', { timeout: 8000 }); const [a, b] = await leapOf(page); await say(page, [[a, 1.2], [b + wrong, 1.4, undefined, 1.25]]); };
    await button('Next').click(); await button('Sing').click(); await leap(); await expect(status).toHaveText('Landed', { timeout: 6000 }); await shot('2');
    await button('Next').click(); await button('Sing').click(); await leap(3); await expect(status).toHaveText(/Too/, { timeout: 6000 }); await shot('3'); await button('New leap').click();
    await button('Challenge').click();
    for (let i = 0; i < 8; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i), { timeout: 9000 }); await leap(i ? 0 : 3); if (!i) await shot('4'); }
    await expect(page.getByRole('heading', { name: 'Passed, 7 of 8' })).toBeVisible({ timeout: 9000 }); await shot('5');
  });

  lesson('dots and ties', 'dotted', async (page, shot, button) => {
    await button('Dotted quarter').click(); await button('Play').click(); await page.waitForTimeout(4000); await shot('1'); await button('Pause').click();
    await button('Next').click(); await shot('2'); await button('In the bar').click(); await shot('2b');
    await button('Next').click(); await act(page, { taps: await tap(page) }); await button('Start').click(); await expect(page.getByRole('status')).toHaveText('Right', { timeout: 16000 }); await shot('3');
    await button('Challenge').click();
    for (let i = 0; i < 4; i++) { await expect(page.getByRole('heading', { name: `Tap rhythm ${i + 1}` })).toBeVisible({ timeout: 16000 }); await act(page, { taps: i ? await tap(page) : [1, 1, 1, 1, 1, 1, 1, 1] }); if (i === 2) await shot('4'); await button('Start').click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 3 of 4' })).toBeVisible({ timeout: 16000 });
  });

  lesson('three and six time', 'metre', async (page, shot, button) => {
    await shot('1'); await button('Next').click(); await button('Long, short').click(); await button('Play').click(); await expect.poll(async () => Number(await page.getByRole('slider').getAttribute('aria-valuenow')), { timeout: 8000 }).toBeGreaterThanOrEqual(1); await shot('2'); await button('Pause').click();
    await button('Next').click(); await act(page, { count: 3, taps: await tap(page) }); await button('Start').click(); await expect(page.getByRole('status')).toHaveText('Right', { timeout: 16000 }); await button('New rhythm').click(); await shot('3'); await act(page, { taps: await tap(page) }); await button('Start').click(); await expect(page.getByRole('status')).toHaveText('Right', { timeout: 16000 });
    const kind = async () => { await page.waitForTimeout(80); const t = await midis(page); const n = t.length; return n % 1 ? 0 : [12, 16, 18].findIndex((len, i) => { const own = t.slice(-len), bar = [[60, 64, 64], [60, 64, 67, 64], [60, 64, 64, 67, 64, 64]][i]; return own.length === len && own.every((m, k) => m === bar[k % bar.length]); }); };
    await button('Next').click(); await button('Hear it').click(); await button(['3/4', '4/4', '6/8'][await kind()]).click(); await expect(page.getByRole('status')).toContainText('Right.'); await shot('4');
    await button('Challenge').click();
    for (let i = 0; i < 6; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); const k = await kind(); if (!i) await shot('5'); await button(['3/4', '4/4', '6/8'][i ? k : (k + 1) % 3]).click(); }
    for (let i = 6; i < 10; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i), { timeout: 16000 }); await act(page, { taps: await tap(page) }); if (i === 8) await shot('6'); await button('Start').click(); }
    await expect(page.getByRole('heading', { name: 'Passed, 9 of 10' })).toBeVisible({ timeout: 16000 });
  });

  lesson('phrasing', 'phrasing', async (page, shot, button) => {
    const tunes = Array.from({ length: PHRASE_TUNES }, (_, i) => phraseTune(i, 'high')), names = (s: (typeof tunes)[0]) => s.notes.map((n) => ['Do', '', 'Re', '', 'Mi', 'Fa', '', 'Sol', '', 'La'][n.midi - 60]).join(' ');
    const shown = async () => { const t = (await page.locator('.staff svg').evaluateAll((l) => l.map((s) => s.getAttribute('aria-label')!.split(': ')[1]))).join(' '); return tunes.find((s) => names(s) === t)!; };
    const last = (s: (typeof tunes)[0]) => s.notes.find((n) => n.start + n.len === s.phrases![0][1])!;
    await button('Play').click(); await page.waitForTimeout(4000); await shot('1'); await button('Pause').click(); await button('Note by note').click(); await button('Next').click();
    await page.locator('[data-note="n0"]').click(); await expect(page.getByRole('status')).toContainText('Not there'); await page.locator(`[data-note="${last(await shown()).id}"]`).click(); await expect(page.getByRole('status')).toContainText('Right.'); await shot('2');
    const sung = (s: (typeof tunes)[0], gasp = -1) => s.notes.map((n, i) => [n.midi, n.start, n.len - (n === last(s) || i === gasp ? .5 : 0)]);
    await button('Next').click(); await act(page, { bpm: 84, tune: sung(await shown(), 1) }); await button('Sing').click(); await expect(page.getByRole('status')).toContainText('Phrase 1: breath after', { timeout: 30000 }); await shot('3');
    await button('Challenge').click();
    for (let i = 0; i < 4; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); const s = await shown(); if (!i) await shot('4'); await page.locator(`[data-note="${i ? last(s).id : 'n0'}"]`).click(); }
    await expect(page.getByText('One breath for each curve.')).toBeVisible(); await shot('5'); await act(page, { tune: sung(await shown()) }); await button('Sing').click(); await expect(page.getByRole('heading', { name: 'Passed, 5 of 6' })).toBeVisible({ timeout: 30000 });
  });

  lesson('dynamics', 'dynamics', async (page, shot, button) => {
    await button('mf').click(); await shot('1'); await button('Next').click(); await shot('2');
    const status = page.getByRole('status'), LOUD: Record<string, [number, [number, number], number?][]> = { step: [[3.3, [.03, .03]], [3.3, [.3, .3], 3.3]], grow: [[6.6, [.03, .35]]], fade: [[6.6, [.35, .03]]] };
    const hold = async (shape: string, first: string) => { await button('Sing').click(); await expect(status).toHaveText(first, { timeout: 9000 }); await say(page, LOUD[shape].map(([s, l, w]) => [60, s, l, w])); };
    await button('Next').click(); await hold('step', 'Soft'); await page.waitForTimeout(5000); await shot('3'); await expect(status).toHaveText('Well shaped', { timeout: 9000 });
    await button('Next').click(); await hold('fade', 'Grow'); await expect(status).toHaveText('Faded', { timeout: 9000 }); await shot('4'); await button('Fade').click(); await expect(status).toHaveText('\u00a0');
    // Remembers how loud each note was asked to be, since pitch alone can't tell these apart.
    await page.evaluate(() => { const w = window as unknown as { vols: number[] }, own = AudioParam.prototype.linearRampToValueAtTime; w.vols = []; const set = AudioParam.prototype.setValueAtTime; let a = 0; AudioParam.prototype.setValueAtTime = function (v, t) { a = v; return set.call(this, v, t); }; AudioParam.prototype.linearRampToValueAtTime = function (v, t) { if (a > .05 && a !== .3 && v > .05) w.vols.push(a, v); return own.call(this, v, t); }; });
    await button('Challenge').click();
    for (let i = 0; i < 6; i++) { await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); await page.waitForTimeout(150); const v = (await page.evaluate(() => (window as unknown as { vols: number[] }).vols)).slice(-10), is = Math.abs(v[0] - v[9]) < .05 ? (v[0] < .5 ? 'Soft' : 'Loud') : v[9] > v[0] ? 'Grows' : 'Fades'; if (!i) await shot('5'); await button(is).click(); }
    await expect(page.getByRole('heading', { name: 'Soft, then loud' })).toBeVisible(); await hold('step', 'Soft'); await expect(page.getByRole('heading', { name: 'Grow', exact: true })).toBeVisible({ timeout: 12000 }); await shot('6'); await hold('grow', 'Grow'); await expect(page.getByRole('heading', { name: 'Fade', exact: true })).toBeVisible({ timeout: 12000 }); await hold('grow', 'Fade');
    await expect(page.getByRole('heading', { name: 'Passed, 8 of 9' })).toBeVisible({ timeout: 12000 }); await expect(page.getByRole('list', { name: 'Result' })).toHaveText('FadeGrew'); await shot('7');
  });
}
