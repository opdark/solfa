import type { Note, Song } from './types';
import { choirSong, stacks } from './choir';

const base = (id: string, notes: Note[], more: Partial<Song> = {}): Song => ({ id, name: '', createdAt: 0, bpm: 76, beats: 4, key: 0, tuning: 0, notes, ...more });
type Random = () => number;
export const SCALE_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];
const UP = [0, 2, 4, 5, 7, 9, 11];
/** The notes of each chord, by name. The La chord is the minor one. */
export const IN: Record<string, string[]> = { Do: ['Do', 'Mi', 'Sol'], Fa: ['Fa', 'La', 'Do'], Sol: ['Sol', 'Ti', 'Re'], La: ['La', 'Do', 'Mi'] };
const nameOf = (midi: number) => SCALE_NAMES[UP.indexOf(((midi % 12) + 12) % 12)];

// ---- Bass lines ----
/** Upper voices for each chord, lying close to one another. */
const ABOVE: Record<string, number[]> = { Do: [60, 64, 67], Fa: [60, 65, 69], Sol: [59, 62, 67], La: [60, 64, 69] };
const PROGRESSIONS = ['Do Fa Do Sol La Fa Sol Do', 'Do Sol La Fa Do Fa Sol Do', 'Do La Fa Sol Do Fa Sol Do', 'Do Fa Sol Do La Fa Sol Do', 'Do Do Fa Fa Sol Sol Do Do', 'Do Sol Do Fa Do Fa Sol Do'].map((p) => p.split(' '));
export const BASS_TASKS = PROGRESSIONS.length;
export const chordsOf = (i: number, bars = 8) => (bars === 8 ? PROGRESSIONS[i] : PROGRESSIONS[i].slice(8 - bars));
/** Where the bass sings each note: from low Mi up to Re. */
export const bassPitch = (name: string) => ({ Do: 48, Re: 50, Mi: 40, Fa: 41, Sol: 43, La: 45, Ti: 47 })[name]!;
/** Chords by name above the staff, sounding softly, and the bass as written so far. */
export function bassSong(chords: string[], bass: (string | null)[]): Song {
  return base(`bass-${chords.join('')}`, bass.flatMap((n, i) => (n ? [{ id: `b${i}`, midi: bassPitch(n), start: i * 4, len: 4 }] : [])), { bass: true, bars: chords.length, chords: chords.map((c, i) => ({ at: i * 4, name: c === 'La' ? 'La minor' : c })), others: [{ notes: stacks(chords.map((c) => ABOVE[c]), chords.map(() => 4), 'o'), unseen: true }] });
}
/** What is wrong with a bass note, or null when it carries its chord. */
export function bassTrouble(chords: string[], bass: (string | null)[], i: number): string | null {
  const n = bass[i], c = chords[i], place = n ? IN[c].indexOf(n) : -1, called = c === 'La' ? 'La minor' : c;
  if (!n) return 'Empty';
  if (place < 0) return `${n} is not in ${called}`;
  if (place === 2) return `${n} is weak under ${called}`;
  if (place && (i === 0 || i === chords.length - 1)) return `${i ? 'End' : 'Start'} on ${c}`;
  return null;
}
/** The same chords over their own names, or over a line that walks. */
export const lineSong = (walks: boolean): Song => bassSong(['Do', 'Sol', 'La', 'Do', 'Fa', 'Do', 'Sol', 'Do'], walks ? ['Do', 'Ti', 'La', 'Mi', 'Fa', 'Mi', 'Sol', 'Do'] : ['Do', 'Sol', 'La', 'Do', 'Fa', 'Do', 'Sol', 'Do']);

// ---- Voice leading ----
/** Soprano, alto, tenor and bass. */
export type Chord4 = [number, number, number, number];
export const VOICES = ['soprano', 'alto', 'tenor', 'bass'];
/** The first thing weak about moving from one chord to the next, seen from one voice, or null. */
export function weakness(a: Chord4, b: Chord4, chord: string, voice: number): string | null {
  const n = nameOf(b[voice]);
  if (!IN[chord].includes(n)) return `${n} is not in ${chord === 'La' ? 'La minor' : chord}`;
  if (b.some((m, i) => i && m > b[i - 1])) return 'Crosses another voice';
  const missing = IN[chord].find((x) => !b.some((m) => nameOf(m) === x)); if (missing) return `${missing} is missing`;
  for (let i = 0; i < 4; i++) {
    if (i === voice) continue;
    const before = Math.abs(a[voice] - a[i]) % 12, after = Math.abs(b[voice] - b[i]) % 12, moved = (b[voice] - a[voice]) * (b[i] - a[i]) > 0;
    if (moved && before === after && (after === 7 || after === 0)) return `Parallel ${after ? 'fifths' : 'octaves'} with the ${VOICES[i]}`;
  }
  return voice < 3 && Math.abs(b[voice] - a[voice]) > 4 ? 'Jumps too far' : null;
}
/** The nearest note of that name to where the voice was. */
export const nearest = (from: number, name: string) => { const up = UP[SCALE_NAMES.indexOf(name)], d = ((up - from) % 12 + 18) % 12 - 6; return from + d; };
export interface Weak { from: string; to: string; a: Chord4; /** With one note that should change. */ b: Chord4; voice: number; why: string; /** The only note that mends it. */ fix: string }
const RANGE = [[60, 76], [55, 69], [53, 67], [41, 55]], MOVES = [['Do', 'Fa'], ['Do', 'Sol'], ['Fa', 'Sol'], ['Sol', 'Do'], ['Fa', 'Do'], ['Do', 'La'], ['La', 'Fa'], ['Sol', 'La']];
function voicings(chord: string): Chord4[] {
  const pool = (v: number) => { const out: number[] = []; for (let m = RANGE[v][0]; m <= RANGE[v][1]; m++) if (IN[chord].includes(nameOf(m) ?? '')) out.push(m); return out; }, root = pool(3).filter((m) => nameOf(m) === chord);
  return root.flatMap((b) => pool(2).flatMap((t) => pool(1).flatMap((a) => pool(0).map((s): Chord4 => [s, a, t, b])))).filter(([s, a, t, b]) => s > a && a > t && t > b && s - a <= 12 && a - t <= 12 && IN[chord].every((x) => [s, a, t, b].some((m) => nameOf(m) === x)));
}
let bank: Weak[] | undefined;
/** Every two-chord example with exactly one weak note and exactly one way to mend it. */
export function weakBank(): Weak[] {
  if (bank) return bank;
  bank = [];
  for (const [from, to] of MOVES) for (const a of voicings(from)) for (const good of voicings(to)) {
    if ([0, 1, 2, 3].some((v) => weakness(a, good, to, v))) continue;
    for (const voice of [0, 1, 2]) for (const m of [good[voice] - 12, ...IN[to].map((n) => nearest(a[voice], n)), good[voice] + 12]) {
      if (m === good[voice] || m < RANGE[voice][0] || m > RANGE[voice][1] || nameOf(m) === nameOf(good[voice])) continue;
      const b = [...good] as Chord4; b[voice] = m; const why = weakness(a, b, to, voice); if (!why || why.startsWith('Crosses')) continue;
      const fixes = SCALE_NAMES.filter((n) => { const c = [...good] as Chord4; c[voice] = nearest(a[voice], n); return !weakness(a, c, to, voice); });
      if (fixes.length === 1) bank.push({ from, to, a, b, voice, why, fix: fixes[0] });
    }
  }
  return bank;
}
const pick = <T,>(list: T[], rnd: Random) => list[Math.floor(rnd() * list.length)];
/** Different chord changes, with at least two parallels and two notes gone missing. */
export function weakQuestions(rnd: Random = Math.random): Weak[] {
  const all = weakBank(), out: Weak[] = [];
  for (const kind of [...['Parallel', 'missing', 'Parallel', 'missing', ''].map((k) => ({ k, r: rnd() })).sort((x, y) => x.r - y.r).map((x) => x.k)]) { const left = all.filter((w) => w.why.includes(kind) && !out.some((o) => o.from === w.from && o.to === w.to)); out.push(pick(left.length ? left : all, rnd)); }
  return out;
}
/** The pair on two staves. The weak voice is written on its own so that it can be circled. */
export function weakSong(w: Weak, now: number = w.b[w.voice]): Song {
  const rest = [0, 1, 2].filter((v) => v !== w.voice), bass = [w.a[3], w.b[3]];
  return base('weak', [{ id: 'a', midi: w.a[w.voice], with: rest.map((v) => w.a[v]), start: 0, len: 4 }, { id: 'b', midi: now, with: rest.map((v) => w.b[v]), start: 4, len: 4 }], { chords: [w.from, w.to].map((c, i) => ({ at: i * 4, name: c === 'La' ? 'La minor' : c })), others: [{ notes: bass.map((midi, i) => ({ id: `o${i}`, midi, start: i * 4, len: 4 })), below: true, bass: true, plain: true }] });
}
const together = (id: string, chords: Chord4[], names: string[]): Song => base(id, stacks(chords.map(([s, a, t]) => [s, a, t]), chords.map(() => 4)), { chords: names.map((name, i) => ({ at: i * 4, name })), others: [{ notes: chords.map((c, i) => ({ id: `o${i}`, midi: c[3], start: i * 4, len: 4 })), below: true, bass: true, plain: true }] });
export const smoothSong = (smooth: boolean) => together(smooth ? 'smooth' : 'jumpy', smooth ? [[67, 64, 60, 48], [69, 65, 60, 41], [67, 62, 59, 43], [67, 64, 60, 48]] : [[67, 64, 60, 48], [72, 69, 65, 53], [74, 71, 67, 55], [67, 64, 60, 48]], ['Do', 'Fa', 'Sol', 'Do']);
export const parallelSong = (good: boolean) => together(good ? 'apart' : 'parallel', good ? [[69, 65, 60, 41], [67, 62, 59, 43]] : [[69, 65, 60, 41], [71, 67, 62, 43]], ['Fa', 'Sol']);

// ---- Texture and form ----
export const TEXTURES = ['Solo', 'Unison', 'Backing', 'Chords'];
const SHORT = .5;
/** Four bars of a piece in one texture, starting at a given beat. The tune is always the singer's own line. */
function textured(piece: number, texture: number, from: number): { tune: Note[]; rest: Note[] } {
  const s = choirSong(piece, 0), move = (n: Note, k: string): Note => ({ ...n, id: `${from}${k}${n.id}`, start: n.start + from }), tune = s.notes.map((n) => move(n, 't'));
  if (texture === 0) return { tune, rest: [] };
  if (texture === 1) return { tune, rest: [12, 24].flatMap((by) => s.notes.map((n) => move({ ...n, midi: n.midi - by }, `u${by}`))) };
  if (texture === 3) return { tune, rest: s.others!.flatMap((o) => o.notes.map((n) => move(n, 'c'))) };
  // Backing: the bass on one and three, the others short in between.
  const at = (v: number, b: number) => s.others![v].notes.find((n) => n.start <= b && b < n.start + n.len)!.midi;
  return { tune, rest: Array.from({ length: 16 }, (_, b) => (b % 2 ? [0, 1].map((v) => ({ id: `${from}k${v}${b}`, midi: at(v, b), start: from + b, len: SHORT })) : [{ id: `${from}b${b}`, midi: at(2, b), start: from + b, len: 1 }])).flat() };
}
export function planSong(piece: number, plan: number[]): Song {
  const parts = plan.map((t, i) => textured(piece, t, i * 16));
  return base(`plan-${piece}-${plan.join('')}`, parts.flatMap((p) => p.tune), { others: [{ notes: parts.flatMap((p) => p.rest), unseen: true }] });
}
/** Advice on the shape of a plan, or null when it works. */
export function planTrouble(plan: number[]): string | null {
  if (plan.some((t, i) => i && t === plan[i - 1])) return 'Change something each time';
  if (plan[0] === Math.max(...plan)) return 'Start thinner';
  return plan[plan.length - 1] !== Math.max(...plan) ? 'End fuller' : null;
}
export interface Brief { say: string; fits: number[][] }
export const BRIEFS: Brief[] = [
  { say: 'Start alone. Add voices each time. End in full chords.', fits: [[0], [1, 2], [3]] },
  { say: 'All on one tune. Then a voice alone. End in full chords.', fits: [[1], [0], [3]] },
  { say: 'Full chords. Then the tune over short notes. Full chords again.', fits: [[3], [2], [3]] },
  { say: 'One voice alone. Then the tune over short notes. End all on one tune.', fits: [[0], [2], [1]] },
];

// ---- Vocal percussion ----
export const PATTERNS = [['B', '', 'Ts', '', 'K', '', 'Ts', ''], ['B', '', 'Ts', '', 'K', '', 'Ts', 'Ts'], ['B', '', 'Ts', 'B', 'K', '', 'Ts', ''], ['B', 'Ts', '', 'Ts', 'K', '', 'Ts', '']] as const;

// ---- Record and balance ----
/** The order to record in: the tune, then the bass to stand on, then the middle. */
export const ORDER = [0, 3, 1, 2];
/** Levels from 0 to 10 for soprano, alto, tenor and bass. */
export function balanceTrouble([s, a, t, b]: number[]): string | null {
  const names = ['tune', 'alto', 'tenor', 'bass'], lost = [s, a, t, b].findIndex((v) => v < 2);
  if (lost >= 0) return `The ${names[lost]} is lost`;
  if (s <= Math.max(a, t, b)) return 'Bring up the tune';
  return b <= Math.max(a, t) ? 'Bring up the bass' : null;
}
export const singable = (i: number, part: number): Song => ({ ...choirSong(i, part), others: undefined });
/** Four textures by ear, never the same twice in a row. */
export function textureQuestions(pieces: number, rnd: Random = Math.random): { piece: number; is: number }[] { const out: { piece: number; is: number }[] = []; while (out.length < 4) { const is = Math.floor(rnd() * TEXTURES.length); if (is !== out[out.length - 1]?.is) out.push({ piece: Math.floor(rnd() * pieces), is }); } return out; }
export const briefOf = (rnd: Random = Math.random) => pick(BRIEFS, rnd);
