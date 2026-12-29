import { describe, expect, test } from 'vitest';
import { findBeats } from '../src/audio/beats';
import { conceptOf } from '../src/lessons/content';
import { judgeBeats, type Drum } from '../src/lessons/judge';
import { BASS_TASKS, BRIEFS, IN, ORDER, PATTERNS, TEXTURES, balanceTrouble, bassPitch, bassSong, bassTrouble, chordsOf, lineSong, nearest, parallelSong, planSong, planTrouble, smoothSong, weakBank, weakQuestions, weakSong, weakness, type Chord4 } from '../src/music/arrange';
import { CHOIR_PIECES } from '../src/music/choir';
import { random } from './voice';

const each = (n: number) => Array.from({ length: n }, (_, i) => i), NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];

test('a bass on every chord’s own note is always right, and its trouble is named', () => {
  for (const i of each(BASS_TASKS)) { const c = chordsOf(i); expect(c.length).toBe(conceptOf('floor')!.of); expect(c[0] + c[7]).toBe('DoDo'); expect(c.every((_, b) => !bassTrouble(c, c, b))).toBe(true); expect(chordsOf(i, 4).length).toBe(4); expect(bassSong(c, c).notes.length).toBe(8); expect(bassSong(c, c.map(() => null)).notes).toEqual([]); }
  const c = ['Do', 'Sol', 'La', 'Do'], say = (b: (string | null)[]) => c.map((_, i) => bassTrouble(c, b, i));
  expect(say(['Mi', 'Ti', 'Mi', null])).toEqual(['Start on Do', null, 'Mi is weak under La minor', 'Empty']); expect(say(['Do', 'Fa', 'Do', 'Sol'])).toEqual([null, 'Fa is not in Sol', null, 'Sol is weak under Do']);
  for (const n of NAMES) expect(bassPitch(n)).toBeLessThan(53);
  // The walking line really is smoother.
  const leaps = (w: boolean) => lineSong(w).notes.reduce((s, n, i, all) => s + (i ? Math.abs(n.midi - all[i - 1].midi) : 0), 0); expect(leaps(true)).toBeLessThan(leaps(false));
});
describe('voice leading', () => {
  test('every weak note has one cure, and the cure sounds right', () => {
    const bank = weakBank(); expect(bank.length).toBeGreaterThan(100);
    for (const w of bank) {
      const good = [...w.b] as Chord4; good[w.voice] = nearest(w.a[w.voice], w.fix);
      expect(weakness(w.a, w.b, w.to, w.voice)).toBe(w.why); expect(weakness(w.a, good, w.to, w.voice)).toBeNull();
      expect(NAMES.filter((n) => { const c = [...w.b] as Chord4; c[w.voice] = nearest(w.a[w.voice], n); return !weakness(w.a, c, w.to, w.voice); })).toEqual([w.fix]);
      expect(IN[w.to]).toContain(w.fix);
    }
  });
  test('sets are varied', () => { for (let seed = 1; seed < 200; seed++) { const q = weakQuestions(random(seed)); expect(q.length).toBe(5); expect(new Set(q.map((w) => w.from + w.to)).size).toBeGreaterThanOrEqual(4); expect(q.filter((w) => w.why.includes('Parallel')).length).toBeGreaterThanOrEqual(1); } });
  test('the examples show what they say', () => {
    const chords = (smooth: boolean) => { const s = smoothSong(smooth); return s.notes.map((n, i) => [n.midi, ...n.with!, s.others![0].notes[i].midi] as Chord4); }, names = ['Do', 'Fa', 'Sol', 'Do'], weak = (c: Chord4[]) => c.slice(1).flatMap((b, i) => [0, 1, 2, 3].filter((v) => weakness(c[i], b, names[i + 1], v)));
    expect(weak(chords(true))).toEqual([]); expect(weak(chords(false)).length).toBeGreaterThan(3);
    for (const good of [true, false]) { const s = parallelSong(good), [a, b] = s.notes.map((n, i) => [n.midi, ...n.with!, s.others![0].notes[i].midi] as Chord4); expect(each(4).some((v) => /Parallel/.test(weakness(a, b, 'Sol', v) ?? ''))).toBe(!good); }
    const w = weakBank()[0], s = weakSong(w); expect(s.notes[1].midi).toBe(w.b[w.voice]); expect(s.notes[1].with!.length).toBe(2);
  });
});
test('textures differ, plans play in full, and advice fits', () => {
  for (const p of each(CHOIR_PIECES)) { const voices = each(4).map((t) => planSong(p, [t]).others![0].notes.length); expect(voices[0]).toBe(0); expect(new Set(voices).size).toBe(4); const s = planSong(p, [0, 1, 3]); expect(Math.max(...s.notes.map((n) => n.start + n.len))).toBe(48); expect(new Set([...s.notes, ...s.others![0].notes].map((n) => n.id)).size).toBe(s.notes.length + s.others![0].notes.length); }
  expect(planTrouble([0, 0, 3])).toBe('Change something each time'); expect(planTrouble([3, 0, 1])).toBe('Start thinner'); expect(planTrouble([0, 3, 1])).toBe('End fuller'); expect(planTrouble([0, 2, 3])).toBeNull();
  for (const b of BRIEFS) { expect(b.fits.length).toBe(3); for (const f of b.fits) for (const t of f) expect(TEXTURES[t]).toBeTruthy(); }
  expect(balanceTrouble([8, 5, 5, 7])).toBeNull(); expect(balanceTrouble([5, 5, 5, 7])).toBe('Bring up the tune'); expect(balanceTrouble([9, 5, 5, 4])).toBe('Bring up the bass'); expect(balanceTrouble([9, 0, 5, 6])).toBe('The alto is lost'); expect([...ORDER].sort()).toEqual([0, 1, 2, 3]);
});

describe('vocal percussion', () => {
  /** Mouth sounds: a lip thump, a hiss and a tongue crack, no two alike, in a room that is never silent. */
  const beatbox = (pattern: readonly Drum[], bars: number, bpm: number, { late = .06, jitter = .015, skip = 0, drift = 0, swap = false, seed = 5, room = .002, level = 1 } = {}) => {
    const rate = 44100, half = 30 / bpm, zero = .5, rnd = random(seed), pcm = new Float32Array(Math.ceil((zero + bars * 8 * half + 1) * rate)); for (let i = 0; i < pcm.length; i++) pcm[i] = (rnd() - .5) * room;
    for (let i = 0; i < bars * 8; i++) {
      const is = pattern[i % 8]; if (!is || rnd() < skip) continue; const at = zero + i * half * (1 + drift) + late + (rnd() - .5) * 2 * jitter, amp = level * (.7 + rnd() * .5), kind = swap ? 'K' : is, len = kind === 'B' ? .11 : kind === 'Ts' ? .09 : .08; let ph = 0, a = 0, b = 0, c = 0;
      for (let k = 0; k < len * rate; k++) { const t = k / rate, n = rnd() * 2 - 1, env = Math.min(1, t / .003) * Math.exp(-t / (len / 4)); let x: number; if (kind === 'B') { ph += (60 + 70 * Math.exp(-t / .03)) / rate; x = Math.sin(2 * Math.PI * ph) * .5 + n * .03 * Math.exp(-t / .01); } else if (kind === 'Ts') { a += .55 * (n - a); x = (n - a) * .3; } else { b += .28 * (n - b); c += .09 * (b - c); x = (b - c) * .9; } const q = Math.floor(at * rate) + k; if (q < pcm.length) pcm[q] += x * env * amp; }
    }
    return { pcm, rate, zero };
  };
  const words = (o = {}, p: readonly Drum[] = PATTERNS[0], bars = 16) => { const v = beatbox(p, bars, 100, o); return judgeBeats(p, findBeats(v.pcm, v.rate), 100, v.zero, bars); };
  test('kept well, at any loudness, in every pattern', () => { for (const p of PATTERNS) for (const o of [{}, { level: .15 }, { jitter: .03, seed: 8 }, { late: .15 }, { late: 0 }]) expect(words(o, p).filter((x) => !x.ok), `${p} ${JSON.stringify(o)}`).toEqual([]); });
  test('one result for each four bars, and one for the sounds', () => { expect(words().length).toBe(conceptOf('drums')!.of); expect(words()[0]).toEqual({ label: 'Bars 1 to 4', ok: true, detail: '16 of 16' }); expect(words({}, PATTERNS[1], 4).length).toBe(2); });
  test('says what slipped', () => {
    expect(words({ skip: .5 }).slice(0, 4).filter((x) => x.ok)).toEqual([]); const fast = words({ drift: -.012 }); expect(fast[0].ok).toBe(true); expect(fast[3].ok).toBe(false); expect(words({ drift: .012 })[3].ok).toBe(false);
    expect(words({ swap: true })[4]).toEqual({ label: 'Three sounds', ok: false, detail: 'Hard to tell apart' }); expect(judgeBeats(PATTERNS[0], findBeats(new Float32Array(400000), 44100), 100, .5, 4).every((x) => x.detail === 'Not heard')).toBe(true);
  });
});
