import { describe, expect, test } from 'vitest';
import { assess } from '../src/audio/assess';
import { judgeOwn, judgeSight, leaked } from '../src/lessons/judge';
import { CHOIR_PIECES, choirSong } from '../src/music/choir';
import type { Song } from '../src/music/types';
import { sing, type Style, type Tune } from './voice';

const each = (n: number) => Array.from({ length: n }, (_, i) => i), tune = (n: Song['notes']): Tune => n.map((x) => [x.midi, x.start, x.len]);
const at = (n: Song['notes'], b: number) => n.find((x) => x.start <= b && b < x.start + x.len)!.midi, end = (n: Song['notes']) => n[n.length - 1].start + n[n.length - 1].len;
const triad = (pitches: number[]) => ['0,4,7', '0,5,9', '2,7,11', '0,4,9', '2,5,9'].includes([...new Set(pitches.map((p) => p % 12))].sort((a, b) => a - b).join());

describe('four parts', () => {
  const RANGE = [[59, 77], [55, 72], [48, 64], [41, 57]];
  test('fill their bars, suit their voices, make true chords and never cross', () => {
    for (const i of each(CHOIR_PIECES)) {
      const v = each(4).map((p) => choirSong(i, p).notes);
      v.forEach((notes, p) => { expect(end(notes), `${i} ${p}`).toBe(16); for (const n of notes) { expect(n.midi, `${i} ${p}`).toBeGreaterThanOrEqual(RANGE[p][0]); expect(n.midi).toBeLessThanOrEqual(RANGE[p][1]); } });
      for (let b = 0; b < 16; b += 2) { const c = v.map((n) => at(n, b)); expect(triad(c), `piece ${i} beat ${b + 1}: ${c}`).toBe(true); expect(c[0] >= c[1] && c[1] >= c[2] && c[2] >= c[3], `piece ${i} beat ${b + 1}: ${c}`).toBe(true); }
      expect(choirSong(i, 1).others!.map((o) => o.name)).toEqual(['Soprano', 'Tenor', 'Bass']); expect(choirSong(i, 1).others!.map((o) => !!o.below)).toEqual([false, true, true]);
    }
  });
  const take = (s: Song, t: Tune, style: Style = {}) => { const v = sing(t, s.bpm, 22050, { sound: 'doo', ...style }); return { v, r: assess(s, v.pcm, v.rate, v.zero)! }; };
  test('sung well in any octave, with no false leak', () => {
    for (const i of each(CHOIR_PIECES)) for (const p of each(4)) for (const by of [0, p > 1 ? 12 : -12]) {
      const s = choirSong(i, p), { v, r } = take(s, tune(s.notes).map(([m, b, l]) => [m + by, b, l]), { seed: i * 4 + p + 1 });
      expect([...judgeSight(r), judgeOwn(s, r)].filter((x) => !x.ok), `${s.id} ${by}`).toEqual([]); expect(leaked(s, v.pcm, v.rate, v.zero), `${s.id} ${by}`).toBe(false);
    }
  }, 60000);
  test('singing somebody else’s part, or the wrong notes, is not a leak', () => {
    for (const i of each(CHOIR_PIECES)) { const s = choirSong(i, 1), { v } = take(s, tune(choirSong(i, 0).notes)); expect(leaked(s, v.pcm, v.rate, v.zero), s.id).toBe(false); const w = take(s, tune(s.notes).map(([m, b, l]) => [m + 2, b, l])).v; expect(leaked(s, w.pcm, w.rate, w.zero), s.id).toBe(false); }
  }, 60000);
  test('hears the other parts coming back through speakers', () => {
    for (const i of each(CHOIR_PIECES)) for (const p of each(4)) for (const level of [.3, 1]) for (const singing of [true, false]) {
      const s = choirSong(i, p), v = sing(tune(s.notes), s.bpm, 22050, { sound: 'doo' }), mix = singing ? v.pcm.slice() : new Float32Array(v.pcm.length);
      s.others!.forEach((o, k) => { const b = sing(tune(o.notes), s.bpm, 22050, { vibrato: 0, scoop: 0, cents: 0, jitter: 0, late: .05, seed: k + 2 }); for (let j = 0; j < mix.length && j < b.pcm.length; j++) mix[j] += b.pcm[j] * level * .5; });
      expect(leaked(s, mix, v.rate, v.zero), `${s.id} at ${level}, singing ${singing}`).toBe(true);
    }
  }, 90000);
  test('knows which part someone slipped onto', () => { const s = choirSong(0, 1), other = choirSong(0, 0).notes, { r } = take(s, tune(s.notes).map(([m, b, l], i) => [i === 2 ? at(other, b) : m, b, l])); expect(judgeOwn(s, r).detail).toBe('Pulled to the soprano'); });
});
