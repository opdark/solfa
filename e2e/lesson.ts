import { chromium, expect, test, type Page } from '@playwright/test';
import { fits } from './fits';
import { person } from './person';
import type { Song } from '../src/music/types';

export type Person = { say: (m: number, s: number, loud?: [number, number], wait?: number) => void; tones: number[]; sing: { on: boolean; shift: number; len: number; after: number } };
export const act = (page: Page, s: object) => page.evaluate((x) => { Object.assign(window, x); }, s);
/** Every pitch the app has sounded so far. */
export const heard = async (page: Page) => (await page.evaluate(() => (window as unknown as Person).tones)).map((hz) => Math.round(69 + 12 * Math.log2(hz / 440)));
export const each = (n: number) => Array.from({ length: n }, (_, i) => i);
const NAMES = ['Do', '', 'Re', '', 'Mi', 'Fa', '', 'Sol', '', 'La', '', 'Ti'], names = (n: Song['notes']) => n.map((x) => [x.midi, ...(x.with ?? [])].map((m) => NAMES[m % 12]).join('+')).join(' ');
/** Which tune is on the screen, read from the singer's own staff. */
export async function shown(page: Page, from: Song[]): Promise<Song> {
  const t = (await page.locator('.staff svg[aria-label^="Staff"]').evaluateAll((l) => l.map((s) => s.getAttribute('aria-label')!.split(': ')[1]).filter((x) => x !== 'rest'))).join(' ');
  const s = from.find((x) => names(x.notes) === t); if (!s) throw new Error(`No tune reads: ${t}`); return s;
}
export const sung = (s: Song, change = (n: Song['notes'][0]) => n.midi) => s.notes.map((n) => [change(n), n.start, n.len]);
type Button = (n: string) => ReturnType<Page['getByRole']>;

/** One lesson from its first page to a passed challenge, on a phone and on a desktop. */
export function lesson(stage: string, title: string, id: string, run: (page: Page, shot: (n: string) => Promise<unknown>, button: Button, name: string) => Promise<void>, { passes = true }: { /** False for a test of the learning pages alone. */ passes?: boolean } = {}) {
  for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`${title} on ${name}`, async ({ baseURL }) => {
    test.setTimeout(150000);
    const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); await page.addInitScript(person);
    const shot = async (n: string) => { await page.screenshot({ path: `test-results/${name}-U-${id}-${n}.png` }); await fits(page, n); };
    await page.goto('/'); await page.getByRole('link', { name: 'Lessons' }).click(); await page.locator(`a[href="#/lessons/${id}/learn"]`).click(); await expect(page.getByRole('button', { name: 'Back to lessons' })).toBeVisible(); await act(page, { bpm: 76 });
    await run(page, shot, (n) => page.getByRole('button', { name: n, exact: true }), name);
    await page.goto('about:blank'); await page.goto('/#/lessons'); await expect(page.getByRole('region', { name: stage })).toContainText(`${passes ? 1 : 0} of 5 passed`); expect(errors).toEqual([]); await browser.close();
  });
}
/** Answers one question after another by ear, getting the first `wrong` ones wrong. */
export async function byEar(page: Page, button: Button, of: number, names: string[], which: (tones: number[]) => number, wrong: number, shot?: (n: string) => Promise<unknown>) {
  for (let i = 0; i < of; i++) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i)); await page.waitForTimeout(150);
    const k = which(await heard(page)); if (!i) await shot?.('ear'); await button(names[i < wrong ? (k + 1) % names.length : k]).click();
  }
}
