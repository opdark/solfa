import type { Note, Song } from './types';

/** Traditional tunes and hymns, all long out of copyright. Easiest first. */
interface Tune {
  id: string; name: string; beats: 3 | 4; bpm: number;
  /** Do for a high voice. A low voice sings an octave below. Chosen so the whole tune sits comfortably. */
  home: number;
  /** One group per bar: d r m f s l t, then ' for the octave above or , for the one below, then the length in beats. "-" is a rest. */
  bars: string;
}
const TUNES: Tune[] = [
  { id: 'lib-buns', name: 'Hot Cross Buns', beats: 4, bpm: 88, home: 60, bars: 'm2 r2 | d4 | m2 r2 | d4 | d d d d | r r r r | m2 r2 | d4' },
  { id: 'lib-mary', name: 'Mary Had a Little Lamb', beats: 4, bpm: 92, home: 60, bars: 'm r d r | m m m2 | r r r2 | m s s2 | m r d r | m m m m | r r m r | d4' },
  { id: 'lib-rhody', name: 'Go Tell Aunt Rhody', beats: 4, bpm: 92, home: 60, bars: 'm2 m r | d2 d2 | r2 r f | m r d2 | s2 s f | m2 m2 | r d r m | d4' },
  { id: 'lib-row', name: 'Lightly Row', beats: 4, bpm: 92, home: 60, bars: 's m m2 | f r r2 | d r m f | s s s2 | s m m2 | f r r2 | d m s s | d4 | r r r r | r m f2 | m m m m | m f s2 | s m m2 | f r r2 | d m s s | d4' },
  { id: 'lib-clair', name: 'Au clair de la lune', beats: 4, bpm: 92, home: 65, bars: 'd d d r | m2 r2 | d m r r | d4 | d d d r | m2 r2 | d m r r | d4 | r r r r | l,2 l,2 | r d t, l, | s,4 | d d d r | m2 r2 | d m r r | d4' },
  { id: 'lib-farm', name: 'Old MacDonald', beats: 4, bpm: 96, home: 65, bars: 'd d d s, | l, l, s,2 | m m r r | d3 s, | d d d s, | l, l, s,2 | m m r r | d4' },
  { id: 'lib-oldman', name: 'This Old Man', beats: 4, bpm: 88, home: 62, bars: 's m s2 | s m s2 | l s f m | r m f m.5 f.5 | s d d.5 d.5 d | d.5 r.5 m.5 f.5 s2 | s r r f | m r d2' },
  { id: 'lib-twinkle', name: 'Twinkle, Twinkle', beats: 4, bpm: 88, home: 60, bars: 'd d s s | l l s2 | f f m m | r r d2 | s s f f | m m r2 | s s f f | m m r2 | d d s s | l l s2 | f f m m | r r d2' },
  { id: 'lib-ode', name: 'Ode to Joy', beats: 4, bpm: 92, home: 65, bars: 'm m f s | s f m r | d d r m | m1.5 r.5 r2 | m m f s | s f m r | d d r m | r1.5 d.5 d2 | r r m d | r m.5 f.5 m d | r m.5 f.5 m r | d r s,2 | m m f s | s f m r | d d r m | r1.5 d.5 d2' },
  { id: 'lib-jacques', name: 'Frère Jacques', beats: 4, bpm: 88, home: 65, bars: 'd r m d | d r m d | m f s2 | m f s2 | s.5 l.5 s.5 f.5 m d | s.5 l.5 s.5 f.5 m d | d s, d2 | d s, d2' },
  { id: 'lib-jingle', name: 'Jingle Bells', beats: 4, bpm: 100, home: 60, bars: 'm m m2 | m m m2 | m s d1.5 r.5 | m4 | f f f1.5 f.5 | f m m m.5 m.5 | m r r m | r2 s2 | m m m2 | m m m2 | m s d1.5 r.5 | m4 | f f f1.5 f.5 | f m m m.5 m.5 | s s f r | d4' },
  { id: 'lib-king', name: 'Good King Wenceslas', beats: 4, bpm: 96, home: 65, bars: 'd d d r | d d s,2 | l, s, l, t, | d2 d2 | d d d r | d d s,2 | l, s, l, t, | d2 d2 | s f m r | m r d2 | l, s, l, t, | d2 d2 | s, s, l, t, | d d r2 | s f m r | d2 f2 | d4' },
  { id: 'lib-grace', name: 'Amazing Grace', beats: 3, bpm: 84, home: 65, bars: '-2 s, | d2 m.5 d.5 | m2 r | d2 l, | s,2 s, | d2 m.5 d.5 | m2 r | s3 | -2 m | s2 m.5 d.5 | m2 r | d2 l, | s,2 s, | d2 m.5 d.5 | m2 r | d3' },
  { id: 'lib-auld', name: 'Auld Lang Syne', beats: 4, bpm: 88, home: 62, bars: "-3 s, | d1.5 d.5 d m | r1.5 d.5 r m | d1.5 d.5 m s | l3 l | s1.5 m.5 m d | r1.5 d.5 r m | d1.5 l,.5 l, s, | d3 l | s1.5 m.5 m d | r1.5 d.5 r l | s1.5 m.5 m s | l3 d' | s1.5 m.5 m d | r1.5 d.5 r m | d1.5 l,.5 l, s, | d4" },
  { id: 'lib-cradle', name: 'Brahms’ Lullaby', beats: 3, bpm: 76, home: 62, bars: "-2 m.5 m.5 | s1.5 m.5 m | s2 m.5 s.5 | d' t1.5 l.5 | l s r.5 m.5 | f r r.5 m.5 | f2 r.5 f.5 | t.5 l.5 s t | d'2 d.5 d.5 | d'2 l.5 f.5 | s2 m.5 d.5 | f s l | s2 d.5 d.5 | d'2 l.5 f.5 | s2 m.5 d.5 | f m r | d3" },
  { id: 'lib-noel', name: 'The First Noel', beats: 3, bpm: 88, home: 62, bars: "-2 m.5 r.5 | d1.5 r.5 m.5 f.5 | s2 l.5 t.5 | d' t l | s2 l.5 t.5 | d' t l | s l t | d' s f | m2 m.5 r.5 | d1.5 r.5 m.5 f.5 | s2 d'.5 t.5 | l2 l | s3 | d' t l | s l t | d' s f | m3" },
  { id: 'lib-silent', name: 'Silent Night', beats: 3, bpm: 88, home: 58, bars: "s1.5 l.5 s | m3 | s1.5 l.5 s | m3 | r'2 r' | t3 | d'2 d' | s3 | l2 l | d'1.5 t.5 l | s1.5 l.5 s | m3 | l2 l | d'1.5 t.5 l | s1.5 l.5 s | m3 | r'2 r' | f'1.5 r'.5 t | d'3 | m'3 | d' s m | s1.5 f.5 r | d3" },
  { id: 'lib-joy', name: 'Joy to the World', beats: 4, bpm: 100, home: 62, bars: "d'2 t1.5 l.5 | s3 f | m2 r2 | d3 s | l3 l | t3 t | d'3 d' | d' t l s | s1.5 f.5 m d' | d' t l s | s1.5 f.5 m m | m m m m.5 f.5 | s3 f.5 m.5 | r r r r.5 m.5 | f3 m.5 r.5 | d d'2 l | s1.5 f.5 m f | m2 r2 | d4" },
];
const UP: Record<string, number> = { d: 0, r: 2, m: 4, f: 5, s: 7, l: 9, t: 11 };

export function read(bars: string, home: number): Note[] {
  const notes: Note[] = []; let start = 0;
  for (const word of bars.split(/[\s|]+/)) {
    const [, letter, octave, length] = word.match(/^([drmfslt-])([',]?)([\d.]*)$/)!, len = length ? Number(length) : 1;
    if (letter !== '-') notes.push({ id: `n${notes.length}`, midi: home + UP[letter] + (octave === "'" ? 12 : octave ? -12 : 0), start, len });
    start += len;
  }
  return notes;
}
/** Two phrases each, with "/" where the first one ends: always on its longest note. */
const PHRASES = ['d r m s | m3 / s | l s f r | d4', 'm m f s | r4 / | s f m r | d4', 's m s l | s2 / m f | s f m r | d4', 'd2 m2 | s4 / | l s f m | r2 d2', 'm r d r | m m m2 / | r r m r | d4', 's s l s | f3 / f | m m r r | d4', 'd m s m | f l s2 / | s f m f | r r d2', 'd m s2 / | l s f m | r m f r | d4', 'm f s l | s m f r | m2 / r r | m r d2'];
export const PHRASE_TUNES = PHRASES.length;
export function phraseTune(i: number, voice: Voice): Song {
  const notes = read(PHRASES[i].replace('/ ', ''), voice === 'low' ? 48 : 60), first = read(PHRASES[i].split('/')[0].replace(/[\s|]+$/, ''), 0).reduce((a, n) => a + n.len, 0), last = notes[notes.length - 1];
  return { id: `phrase-${i}`, name: '', createdAt: 0, bpm: 84, beats: 4, key: 0, tuning: 0, notes, phrases: [[0, first], [first, last.start + last.len]] };
}
export type Voice = 'low' | 'high';
const written = new Map<string, Song>();
function make(t: Tune, voice: Voice): Song {
  const key = t.id + voice, home = t.home - (voice === 'low' ? 12 : 0);
  if (!written.has(key)) written.set(key, { id: t.id, name: t.name, createdAt: 0, bpm: t.bpm, beats: t.beats, key: t.home % 12, tuning: 0, notes: read(t.bars, home) });
  return written.get(key)!;
}
export const library = (voice: Voice): Song[] => TUNES.map((t) => make(t, voice));

/** Repeatable chance: the same day always gives the same tune. */
function dice(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }; }
const RHYTHM: number[][][] = [[[1, 1, 2], [2, 2], [1, 1, 1, 1], [2, 1, 1]], [[1, 1, 1, 1], [2, 1, 1], [1, 2, 1], [3, 1]], [[1, .5, .5, 1, 1], [1.5, .5, 2], [1, 1, .5, .5, 1], [.5, .5, 1, 2]]];
/** New bars to sing at sight, the same ones for the same id. Level 1 moves by step, 2 adds small skips, 3 adds half beats and wider skips. */
export function sightTune(id: string, level: number, voice: Voice, bars = 4): Song {
  const rnd = dice(id), pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)], scale = [0, 2, 4, 5, 7, 9], home = voice === 'low' ? 48 : 60;
  const lengths = [...Array.from({ length: bars - 1 }).flatMap(() => pick(RHYTHM[level - 1])), 4], at = [0];
  // Walk back from the end, so the tune always comes home by step.
  while (at.length < lengths.length) {
    const here = at[at.length - 1], left = lengths.length - at.length;
    const moves = (level === 1 || at.length === 1 ? [1, -1] : level === 2 ? [1, -1, 1, -1, 2, -2] : [1, -1, 1, -1, 2, -2, 3, -3]).filter((m) => here + m >= 0 && here + m <= 5 && here + m <= left - 1);
    at.push(here + (moves.length ? pick(moves) : -here || 0));
  }
  at.reverse(); at[0] = 0;
  let start = 0;
  return { id, name: 'Sight-singing', createdAt: 0, bpm: 72, beats: 4, key: 0, tuning: 0, notes: lengths.map((len, i) => { const n = { id: `n${i}`, midi: home + scale[at[i]], start, len }; start += len; return n; }) };
}
/** New bars around La, made the same way. La is given instead of Do. */
export function minorTune(id: string, voice: Voice): Song {
  const major = sightTune(id, 2, voice), home = voice === 'low' ? 48 : 60, from = [0, 2, 4, 5, 7, 9], to = [-3, -1, 0, 2, 4, 5];
  return { ...major, notes: major.notes.map((n) => ({ ...n, midi: home + to[from.indexOf(n.midi - home)] })) };
}
export const sightId = (day: string, level: number) => `read-${day}-${level}`;
export const isSight = (id: string) => id.startsWith('read-');

/** Songs that come with the app rather than from storage. */
export function builtIn(id: string, voice: Voice): Song | undefined {
  const sight = id.match(/^read-\d{4}-\d\d-\d\d-([123])$/);
  if (sight) { const key = id + voice; if (!written.has(key)) written.set(key, sightTune(id, Number(sight[1]), voice)); return written.get(key); }
  const t = TUNES.find((x) => x.id === id);
  return t && make(t, voice);
}
