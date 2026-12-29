import { deflateRawSync } from 'node:zlib';
import { chromium, expect, test } from '@playwright/test';

const text = (s: string) => [...Buffer.from(s)], size = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255], chunk = (kind: string, b: number[]) => [...text(kind), ...size(b.length), ...b];
const wait = (n: number) => (n > 127 ? [(n >> 7) | 128, n & 127] : [n]);
/** Notes one after another, in ticks of 96 to a beat. */
const line = (channel: number, notes: [number, number][]) => notes.flatMap(([m, beats]) => [0, 0x90 | channel, m, 90, ...wait(beats * 96), 0x80 | channel, m, 0]);
const named = (s: string) => [0, 255, 3, s.length, ...text(s)], END = [0, 255, 47, 0];
/** A tune in D over a bass and drums. */
const midi = Buffer.from([...chunk('MThd', [0, 1, 0, 4, 0, 96]),
  ...chunk('MTrk', [...named('River song'), 0, 255, 0x51, 3, 0x09, 0x27, 0xc0, 0, 255, 0x58, 4, 4, 2, 24, 8, 0, 255, 0x59, 2, 2, 0, ...END]),
  ...chunk('MTrk', [...named('Bass'), ...line(1, [[38, 2], [45, 2], [38, 2], [45, 2]]), ...END]),
  ...chunk('MTrk', [...named('Melody'), ...line(0, [[62, 1], [64, 1], [66, 1], [67, 1], [69, 2], [62, 2]]), ...END]),
  ...chunk('MTrk', [...named('Drums'), ...line(9, [[90, 1], [90, 1], [90, 1], [90, 1], [90, 1], [90, 1], [90, 1], [90, 1]]), ...END])]);
const note = (step: string, octave: number, duration: number, more = '') => `<note><pitch><step>${step}</step>${more.includes('sharp') ? '<alter>1</alter>' : ''}<octave>${octave}</octave></pitch><duration>${duration}</duration>${more.includes('tie') ? `<tie type="${more.split(' ')[1]}"/>` : ''}<voice>1</voice></note>`;
/** A waltz in G that starts on the last beat, with a tie, a chord note and a second voice. */
const score = (top = 3, bottom = 4) => `<?xml version="1.0"?><score-partwise><work><work-title>Mill waltz</work-title></work><part-list/><part id="P1"><measure number="0"><attributes><divisions>2</divisions><key><fifths>1</fifths></key><time><beats>${top}</beats><beat-type>${bottom}</beat-type></time></attributes><sound tempo="108"/>${note('D', 4, 2)}</measure><measure number="1">${note('G', 4, 2)}${note('B', 4, 4).replace('<note>', '<note>')}<backup><duration>4</duration></backup><note><pitch><step>D</step><octave>3</octave></pitch><duration>4</duration><voice>2</voice></note></measure><measure number="2">${note('F', 4, 2, 'sharp')}${note('A', 4, 4, 'tie start')}<note><chord/><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><voice>1</voice></note></measure><measure number="3">${note('A', 4, 2, 'tie stop')}${note('G', 4, 4)}</measure></part></score-partwise>`;
/** A zipped score, as notation apps save it. */
function zip(files: [string, string][]) {
  const local: Buffer[] = [], list: Buffer[] = []; let at = 0;
  for (const [name, body] of files) {
    const n = Buffer.from(name), packed = deflateRawSync(Buffer.from(body)), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(packed.length, 18); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(packed.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    local.push(h, n, packed); list.push(c, n); at += 30 + n.length + packed.length;
  }
  const all = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(all.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...local, all, end]);
}

for (const [name, viewport] of [['phone', { width: 390, height: 844 }], ['small', { width: 320, height: 568 }], ['desktop', { width: 1280, height: 800 }]] as const) test(`song tabs and import on ${name}`, async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chrome' }), page = await (await browser.newContext({ viewport, baseURL })).newPage(), errors: string[] = []; page.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (n: string) => { await page.screenshot({ path: `test-results/${name}-L-${n}.png` }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); };
  const tab = (n: string) => page.getByRole('tab', { name: n, exact: true }), items = page.getByRole('list', { name: 'Songs' }).getByRole('listitem'), file = page.getByLabel('Music file');
  const saved = () => page.evaluate(() => new Promise<{ name: string; beats: number; key: number; bpm: number; imported: boolean; notes: { midi: number; start: number; len: number }[] }[]>((done) => { const r = indexedDB.open('solfa'); r.onsuccess = () => { const q = r.result.transaction('songs').objectStore('songs').getAll(); q.onsuccess = () => { r.result.close(); done(q.result); }; }; }));
  const flat = (s: { notes: { midi: number; start: number; len: number }[] }) => s.notes.map((n) => [n.midi, n.start, n.len]);
  await page.goto('/#/songs'); await expect(items).toHaveCount(18); await expect(tab('All')).toHaveAttribute('aria-selected', 'true'); await shot('1-all'); expect(await page.getByRole('heading', { name: 'Songs' }).evaluate((h) => h.scrollWidth <= h.clientWidth), 'title in full').toBe(true);
  await tab('Recorded').click(); await expect(page.getByText('Nothing recorded yet.')).toBeVisible(); await shot('2-recorded');
  await tab('Recorded').press('ArrowRight'); await expect(tab('Imported')).toBeFocused(); await expect(tab('Imported')).toHaveAttribute('aria-selected', 'true'); await shot('3-imported');

  await file.setInputFiles({ name: 'river.mid', mimeType: 'audio/midi', buffer: midi });
  await expect(page.getByRole('heading', { name: 'River song' })).toBeVisible(); await shot('4-song');
  let [song] = await saved(); expect(song).toMatchObject({ beats: 4, key: 2, bpm: 100, imported: true }); expect(flat(song)).toEqual([[62, 0, 1], [64, 1, 1], [66, 2, 1], [67, 3, 1], [69, 4, 2], [62, 6, 2]]);
  await page.getByRole('button', { name: 'Back to songs' }).click(); await expect(items).toHaveCount(1);

  const waltz = [[62, 2, 1], [67, 3, 1], [71, 4, 2], [66, 6, 1], [69, 7, 3], [67, 10, 2]];
  await file.setInputFiles({ name: 'mill.musicxml', mimeType: 'application/xml', buffer: Buffer.from(score()) }); await expect(page.getByRole('heading', { name: 'Mill waltz' })).toBeVisible();
  song = (await saved()).find((s) => s.name === 'Mill waltz')!; expect(song).toMatchObject({ beats: 3, key: 7, bpm: 108 }); expect(flat(song)).toEqual(waltz);
  await page.getByRole('button', { name: 'Back to songs' }).click();
  await file.setInputFiles({ name: 'mill.mxl', mimeType: 'application/zip', buffer: zip([['META-INF/container.xml', '<container><rootfiles><rootfile full-path="music/a.xml"/></rootfiles></container>'], ['music/a.xml', score().replace('Mill waltz', 'Zipped waltz')]]) }); await expect(page.getByRole('heading', { name: 'Zipped waltz' })).toBeVisible();
  expect(flat((await saved()).find((s) => s.name === 'Zipped waltz')!)).toEqual(waltz);
  await page.getByRole('button', { name: 'Back to songs' }).click(); await expect(items).toHaveCount(3);

  for (const [n, body, says] of [['photo.mid', 'not music', 'Can’t read that file.'], ['cut.mid', midi.subarray(0, 60), 'Can’t read that file.'], ['bad.mxl', 'PK\u0003\u0004nothing', 'Can’t read that file.'], ['odd.musicxml', score(7, 8), '7/8 time isn’t supported yet.'], ['quiet.musicxml', score().replace(/<note>.*?<\/note>/g, ''), 'No tune found']] as const) {
    await tab('Imported').click(); await file.setInputFiles({ name: n, mimeType: 'application/octet-stream', buffer: Buffer.from(body as string) }); await expect(page.getByRole('alert')).toContainText(says);
  }
  await shot('5-problem'); await expect(items).toHaveCount(3);
  await page.reload(); await expect(tab('Imported')).toHaveAttribute('aria-selected', 'true'); await expect(items).toHaveCount(3);
  await tab('Recorded').click(); await expect(items).toHaveCount(0); await tab('Default').click(); await expect(items).toHaveCount(18); await tab('All').click(); await expect(items).toHaveCount(21); await shot('6-all');
  await page.getByRole('button', { name: 'Delete River song' }).click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await expect(items).toHaveCount(20);
  expect(errors).toEqual([]); await browser.close();
});
