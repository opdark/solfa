import { describe, expect, test } from 'vitest';
import { CONCEPTS, midiAt, nameAt, nameQuestions, pitchQuestions, placeQuestions, rhythmQuestions, timed } from '../src/lessons/content';
import { inWords, judgeHold, judgeTaps, sungOff } from '../src/lessons/judge';
import { pitchOf } from '../src/music/theory';
import { random, sing, type Style } from './voice';

describe('questions', () => {
  test('every random set is complete and fair', () => {
    for (let seed = 1; seed < 400; seed++) {
      const place = placeQuestions(random(seed)), name = nameQuestions(random(seed)), rhythm = rhythmQuestions(random(seed)), pitch = pitchQuestions(random(seed));
      expect(place.length).toBe(CONCEPTS[0].of); expect(place.every((q) => q.step >= 0 && q.step <= 8)).toBe(true);
      expect(name.length).toBe(CONCEPTS[1].of); expect(new Set(name.map((q) => q.note)).size).toBe(7); expect(name.some((q, i) => i && q.note === name[i - 1].note)).toBe(false);
      expect(rhythm.length).toBe(CONCEPTS[2].of); expect(rhythm.every((r) => r.reduce((a, b) => a + b) === 8 && [4, 2, 1].some((l) => r.includes(l)))).toBe(true);
      expect(rhythm.every((r) => timed(r).every((n) => Math.floor(n.start / 4) === Math.floor((n.start + n.len - 0.01) / 4))), 'no note crosses a bar').toBe(true);
      expect(pitch.length).toBe(CONCEPTS[3].of);
    }
  });
  test('places on the staff agree with the notation engine', () => { for (let step = 0; step <= 8; step++) { const p = pitchOf(midiAt(step), 7); expect(p.step).toBe(step); expect(p.name).toBe(nameAt(step)); } });
});

describe('tapping', () => {
  const notes = timed([1, 1, 2, 4]), good = notes.map((n) => ({ down: n.start, up: n.start + n.len * 0.85 }));
  const but = (i: number, down: number, up: number) => good.map((p, k) => (k === i ? { down: p.down + down, up: p.up + up } : p));
  test('good', () => expect(judgeTaps(notes, good)).toBeNull());
  test('a constant delay is forgiven', () => expect(judgeTaps(notes, good.map((p) => ({ down: p.down + 0.15, up: p.up + 0.15 })))).toBeNull());
  test('uneven but close', () => { const r = random(4); expect(judgeTaps(notes, good.map((p) => ({ down: p.down + (r() - 0.5) * 0.24, up: p.up })))).toBeNull(); });
  test('late', () => expect(judgeTaps(notes, but(1, 0.35, 0.2))).toBe('Note 2 late'));
  test('early', () => expect(judgeTaps(notes, but(2, -0.35, 0))).toBe('Note 3 early'));
  test('short', () => expect(judgeTaps(notes, but(3, 0, -2))).toBe('Note 4 too short'));
  test('long', () => expect(judgeTaps(notes, but(1, 0, 0.8))).toBe('Note 2 too long'));
  test('missed', () => expect(judgeTaps(notes, good.slice(0, 3))).toBe('Note 4 missed'));
  test('extra', () => expect(judgeTaps(notes, [...good, { down: 5.4, up: 5.6 }])).toBe('Extra tap'));
  test('nothing', () => expect(judgeTaps(notes, [])).toBe('No taps'));
  test('drumming on every beat does not pass', () => expect(judgeTaps(notes, Array.from({ length: 8 }, (_, i) => ({ down: i, up: i + 0.4 })))).not.toBeNull());
});

const one = (midi: number, seconds: number, style: Style = {}) => { const s = sing([[midi, 0, seconds]], 60, 22050, { sound: 'doo', late: 0.3, cents: 0, jitter: 0, ...style }); return s.pcm.slice(4 * 22050); };
describe('singing back', () => {
  test.each([[60, 60, 'In tune'], [60, 48, 'In tune'], [48, 60, 'In tune'], [60, 60.3, 'In tune'], [60, 60.7, 'A little high'], [60, 59.3, 'A little low'], [60, 62, 'Too high'], [67, 65, 'Too low']])('asked for %s, sang %s: %s', (want, sung, words) => {
    for (const sound of ['la', 'hum'] as const) expect(inWords(sungOff(one(sung, 2, { sound }), 22050, want))).toBe(words);
  });
  test('sliding up to the note counts where it settles', () => { const s = sing([[57, 0, 0.6], [60, 0.6, 1.4]], 60, 22050, { sound: 'la', late: 0.2, cents: 0 }); expect(inWords(sungOff(s.pcm.slice(4 * 22050), 22050, 60))).toBe('In tune'); });
  test('silence', () => expect(sungOff(new Float32Array(44100), 22050, 60)).toBeNull());
});

describe('holding a note for 8 beats', () => {
  const beat = 60 / 72, hold = (beats: number, style: Style = {}) => judgeHold(one(60, (beats * beat) / 0.9, style), 22050, beat, 8), ok = (r: { ok: boolean }[]) => r.map((x) => x.ok);
  test('held well', () => { for (const sound of ['la', 'hum', 'doo'] as const) expect(ok(hold(8, { sound })), sound).toEqual([true, true, true]); });
  test('with vibrato', () => expect(ok(hold(8, { vibrato: 0.5 }))).toEqual([true, true, true]));
  test('low voice', () => expect(ok(hold(8, { low: true }))).toEqual([true, true, true]));
  test('let go at 5', () => { const r = hold(5); expect(r[0]).toEqual({ label: 'Length', ok: false, detail: '5 of 8 beats' }); });
  test('wavering', () => { const r = hold(8, { waver: 0.8 }); expect(r[1].detail).toBe('Wavered'); });
  test('a breath in the middle', () => { const a = one(60, 3.6), b = one(60, 3.6), both = new Float32Array(a.length + b.length); both.set(a); both.set(b, a.length); expect(judgeHold(both, 22050, beat, 8)[0].ok).toBe(false); });
  test('fading away', () => { const p = one(60, 7.4); p.forEach((_, i) => { p[i] *= Math.exp(-i / 22050 / 2.6); }); expect(judgeHold(p, 22050, beat, 8)[2].ok).toBe(false); });
  test('silence', () => expect(ok(judgeHold(new Float32Array(22050 * 8), 22050, beat, 8))).toEqual([false, false, false]));
});
