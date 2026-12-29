import { describe, expect, test } from 'vitest';
import { assess } from '../src/audio/assess';
import { GAP_BY, PURE, bassLetter, bassMidi, conceptOf, gapQuestions, letterMidi, letterQuestions, lockQuestions, noteUp, scaleUp } from '../src/lessons/content';
import { LEAKED, judgeEntry, judgeLock, judgeOwn, judgePart, judgeSight, leaked } from '../src/lessons/judge';
import { DUET_TUNES, ENTRY, GAP_TUNES, ROUND_TUNES, duetSong, gapSong, roundSong } from '../src/music/parts';
import type { Song } from '../src/music/types';
import { random, sing, type Style, type Tune } from './voice';

const each = (n: number) => Array.from({ length: n }, (_, i) => i);
const songs: Song[] = [...each(ROUND_TUNES).flatMap((i) => [roundSong(i, 'high'), roundSong(i, 'high', true)]), ...each(GAP_TUNES).flatMap((i) => [gapSong(0, i, 'high'), gapSong(1, i, 'high')]), ...each(DUET_TUNES).map((i) => duetSong(i, 'high'))];
const tune = (notes: Song['notes']): Tune => notes.map((n) => [n.midi, n.start, n.len]);
const at = (notes: Song['notes'], b: number) => notes.find((n) => n.start <= b && b < n.start + n.len);

test('every random set is complete and fair', () => {
  for (let seed = 1; seed < 300; seed++) {
    const lock = lockQuestions(random(seed)), gaps = gapQuestions(random(seed));
    expect(lock.length).toBe(conceptOf('tuning')!.of); expect(new Set(lock).size).toBe(5); expect(lock.every((i) => Math.abs(PURE[i] - noteUp(i) * 100) < 20)).toBe(true);
    expect(gaps.length + 2).toBe(conceptOf('thirds')!.of); expect(gaps.filter((g) => g.is).length).toBe(3); expect(new Set(gaps.map((g) => `${g.is}${g.low}`)).size).toBe(6);
    // Thirds are 3 or 4 half steps wide, sixths 8 or 9.
    for (const g of gaps) expect([[3, 4], [8, 9]][g.is]).toContain(scaleUp(g.low + GAP_BY[g.is]) - scaleUp(g.low));
    expect(letterQuestions(random(seed)).length).toBe(conceptOf('bass')!.of);
  }
});
test('the bass staff', () => { expect(each(9).map(bassLetter).join('')).toBe('GABCDEFGA'); expect(bassMidi(0)).toBe(43); expect([bassLetter(6), bassMidi(6)]).toEqual(['F', 53]); expect([bassLetter(10), bassMidi(10)]).toEqual(['C', 60]); expect(bassMidi(12)).toBe(letterMidi(0)); expect(bassMidi(20)).toBe(letterMidi(8)); });

describe('music in two parts', () => {
  test('fills its bars, suits a voice, and agrees on every strong beat', () => {
    for (const s of songs) {
      const mine = s.notes, theirs = s.others![0].notes, end = (v: Song['notes']) => v[v.length - 1].start + v[v.length - 1].len;
      expect(end(mine) % 4, s.id).toBe(0); expect(end(theirs), s.id).toBe(end(mine));
      expect(Math.min(...mine.map((n) => n.midi)), s.id).toBeGreaterThanOrEqual(57); expect(Math.max(...mine.map((n) => n.midi)), s.id).toBeLessThanOrEqual(72); expect(Math.max(...theirs.map((n) => n.midi)), s.id).toBeLessThanOrEqual(77);
      for (let b = 0; b < end(mine); b += 2) { const x = at(mine, b), y = at(theirs, b); if (x && y) expect([0, 3, 4, 5, 7, 8, 9], `${s.id} beat ${b + 1}: ${x.midi} ${y.midi}`).toContain(Math.abs(y.midi - x.midi) % 12); }
    }
  });
  test('the tune stays above a lower part, and a round copies its first voice', () => {
    for (const s of songs.filter((x) => !x.id.startsWith('round'))) for (const n of s.notes) expect(at(s.others![0].notes, n.start)!.midi, s.id).toBeGreaterThan(n.midi);
    for (const i of each(ROUND_TUNES)) { const s = roundSong(i, 'low'), copy = s.notes.map((n) => [n.midi, n.start - ENTRY, n.len]); expect(s.others![0].notes.slice(0, copy.length).map((n) => [n.midi, n.start, n.len])).toEqual(copy); }
  });
  test('sung well, in either octave', () => {
    songs.forEach((s, i) => { const v = sing(tune(s.notes), s.bpm, 22050, { low: i % 2 === 1, seed: i + 1, sound: 'doo' }), r = assess(s, v.pcm, v.rate, v.zero)!; expect([...judgeSight(r), judgeEntry(s, r), judgeOwn(s, r)].filter((x) => !x.ok), s.id).toEqual([]); expect(leaked(s, v.pcm, v.rate, v.zero), s.id).toBe(false); });
  }, 40000);
  const take = (s: Song, sung: Tune, style: Style = {}) => { const v = sing(sung, s.bpm, 22050, { sound: 'doo', ...style }); return { v, r: assess(s, v.pcm, v.rate, v.zero)! }; };
  test('says when the entry was late, or the singer was pulled across', () => {
    const s = roundSong(0, 'high'), late = take(s, tune(s.notes).map(([m, b, l]) => [m, b + 1, l])); expect(judgeEntry(s, late.r)).toMatchObject({ ok: false, detail: 'Late' });
    const d = duetSong(1, 'high'), pulled = take(d, tune(d.notes).map(([m, b, l], i) => [i === 2 ? at(d.others![0].notes, b)!.midi : m, b, l])); expect(judgeOwn(d, pulled.r)).toMatchObject({ ok: false, detail: 'Pulled to the tune' }); expect(judgePart('Thirds', null).ok).toBe(false);
  }, 20000);
  test('an entry off the beat is caught in every round, and never blamed on the speakers', () => {
    for (const i of each(ROUND_TUNES)) for (const lead of [false, true]) for (const [by, says] of [[-1, 'Early'], [.1, 'On time'], [.3, 'On time'], [1, 'Late'], [2, 'Late'], [4, 'Late']] as const) {
      const s = roundSong(i, 'high', lead), { v, r } = take(s, tune(s.notes).map(([m, b, l]) => [m, b + by, l]), { seed: i + 1 });
      expect(judgeEntry(s, r).detail, `${s.id} ${lead} ${by}`).toBe(says); expect(leaked(s, v.pcm, v.rate, v.zero), `${s.id} ${lead} ${by}`).toBe(false);
    }
  }, 60000);
  test('singing the other part by mistake in another octave is not a leak', () => { const s = duetSong(1, 'high'), v = sing(tune(s.others![0].notes), s.bpm, 22050, { low: true }); expect(leaked(s, v.pcm, v.rate, v.zero)).toBe(false); });
  test('hears its own part coming back through the speakers', () => {
    for (const s of [roundSong(1, 'high'), duetSong(0, 'high'), gapSong(0, 2, 'low')]) {
      const own = sing(tune(s.notes), s.bpm, 22050, { sound: 'doo' }), back = sing(tune(s.others![0].notes), s.bpm, 22050, { vibrato: 0, scoop: 0, cents: 0, jitter: 0 }), mix = (a: number, b: number) => Float32Array.from({ length: Math.max(own.pcm.length, back.pcm.length) }, (_, i) => (own.pcm[i] ?? 0) * a + (back.pcm[i] ?? 0) * b);
      expect(leaked(s, mix(0, 1), 22050, own.zero), `${s.id} alone`).toBe(true); expect(leaked(s, mix(.3, 1), 22050, own.zero), `${s.id} loud`).toBe(true); expect(leaked(s, mix(1, .03), 22050, own.zero), `${s.id} faint`).toBe(false);
      expect(leaked(s, new Float32Array(50000), 22050, 0)).toBe(false);
    }
  }, 30000);
});

describe('locking onto a note', () => {
  const RATE = 22050, ALONE = 1, tone = (cents: number, len: number, { leak = 0, bend = 0, vibrato = 25 } = {}) => { const r = random(3); let p = 0, q = 0; return Float32Array.from({ length: Math.floor((ALONE + 5) * RATE) }, (_, i) => { const t = i / RATE - ALONE, on = t > .4 && t < .4 + len; p += 440 * 2 ** ((6000 + cents + bend * t + vibrato * Math.sin(35 * t) - 6900) / 1200) / RATE; q += 440 * 2 ** ((60 - 69) / 12) / RATE; const wave = (x: number) => [1, 2, 3, 4].reduce((a, h) => a + Math.sin(2 * Math.PI * h * x) / h, 0); return (on ? .15 * wave(p) : 0) + leak * wave(q) + (r() - .5) * .002; }); };
  const judged = (i: number, off: number, len = 4, more = {}) => judgeLock(tone(PURE[i] + off, len, more), RATE, 60, PURE[i], ALONE);
  test('pure, or as a piano has it, in either octave', () => { for (const i of [4, 7, 2, 3, 5]) { expect(judged(i, 0), `${i}`).toBeNull(); expect(judged(i, noteUp(i) * 100 - PURE[i]), `${i} piano`).toBeNull(); expect(judged(i, -1200), `${i} low`).toBeNull(); } }, 20000);
  test('says what went wrong', () => { expect(judged(2, 40)).toBe('A little high'); expect(judged(2, -40)).toBe('A little low'); expect(judged(4, 200)).toBe('Too high'); expect(judged(4, 0, 1.6)).toBe('Let go early'); expect(judged(4, -45, 4, { bend: 22 })).toBe('Wavered'); expect(judged(4, 0, 0)).toBe('Not heard'); }, 20000);
  test('knows Do from the speakers', () => { expect(judged(4, 0, 0, { leak: .1 })).toBe(LEAKED); expect(judged(4, 0, 4, { leak: .1 })).toBe(LEAKED); expect(judged(4, 0, 4, { leak: .003 })).toBeNull(); }, 20000);
});
