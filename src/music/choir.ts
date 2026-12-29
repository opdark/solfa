import type { Note, Song } from './types';
import { read, type Voice } from './library';

const song = (id: string, notes: Note[], more: Partial<Song> = {}): Song => ({ id, name: '', createdAt: 0, bpm: 76, beats: 4, key: 0, tuning: 0, notes, ...more });
const home = (voice: Voice) => (voice === 'low' ? 48 : 60);
/** One chord after another. The first pitch of each is written on its own, the rest stacked on it. */
export const stacks = (chords: number[][], lens: number[], id = 'c'): Note[] => { let start = 0; return chords.map(([midi, ...more], i) => { const n = { id: `${id}${i}`, midi, with: more, start, len: lens[i] }; start += lens[i]; return n; }); };

export const TRIAD: Record<string, number[]> = { Do: [60, 64, 67], Fa: [65, 69, 72], Sol: [67, 71, 74] };
/** The three notes one by one, then all at once. */
export function stackSong(name: string): Song {
  const t = TRIAD[name];
  return song(`stack-${name}`, [...t.map((midi, i) => ({ id: `n${i}`, midi, start: i, len: 1 })), ...stacks([t], [4]).map((n) => ({ ...n, start: 4 }))]);
}
const WALKS = [['Do', 'Fa', 'Sol', 'Do'], ['Do', 'Sol', 'Fa', 'Do'], ['Do', 'Fa', 'Do', 'Sol', 'Do', 'Fa', 'Sol', 'Do'], ['Do', 'Sol', 'Do', 'Fa', 'Do', 'Fa', 'Sol', 'Do']];
export const CHORD_WALKS = WALKS.length;
export const walkSong = (i: number): Song => song(`walk-${i}`, stacks(WALKS[i].map((n) => TRIAD[n]), WALKS[i].map(() => (WALKS[i].length > 4 ? 2 : 4))));
/** A chord sung note by note, up and back. Sol starts below Do, so every chord suits one voice. */
export const spellSong = (i: number, voice: Voice): Song => song(`spell-${i}`, read(['d m s m | d4', "f l d' l | f4", 's, t, r t, | s,4'][i], home(voice)));

/** The tune up to its last two bars, its chords by the half bar, then the closed ending and the open one with theirs. */
const PHRASES: { start: string; under: string; closed: [string, string]; open: [string, string] }[] = [
  { start: 'm f s m | l2 s2', under: 'Do Do Fa Do', closed: ['f2 r2 | d4', 'Fa Sol Do Do'], open: ['m2 d2 | r4', 'Do Do Sol Sol'] },
  { start: 's2 m2 | f2 l2', under: 'Do Do Fa Fa', closed: ['s2 t,2 | d4', 'Do Sol Do Do'], open: ['s2 m2 | r4', 'Do Do Sol Sol'] },
  { start: 'd r m2 | s2 m2', under: 'Do Do Do Do', closed: ['f2 r2 | d4', 'Fa Sol Do Do'], open: ['f2 m2 | r4', 'Fa Do Sol Sol'] },
  { start: 'm2 s2 | l2 f2', under: 'Do Do Fa Fa', closed: ['m2 r2 | d4', 'Do Sol Do Do'], open: ['m2 d2 | t,4', 'Do Do Sol Sol'] },
];
export const PHRASE_ENDS = PHRASES.length;
/** Chords for the bass staff, each standing on its own note. */
const LOW: Record<string, number[]> = { Do: [48, 52, 55], Fa: [41, 48, 57], Sol: [43, 50, 59] };
export function endingSong(i: number, open: boolean, voice: Voice = 'high'): Song {
  const p = PHRASES[i], [tune, under] = open ? p.open : p.closed, names = `${p.under} ${under}`.split(' '), bars = [0, 1, 2, 3].flatMap((b) => (names[b * 2] === names[b * 2 + 1] ? [[names[b * 2], 4]] : [[names[b * 2], 2], [names[b * 2 + 1], 2]])) as [string, number][];
  return song(`end-${i}-${open ? 'open' : 'closed'}`, read(`${p.start} | ${tune}`, home(voice)), { others: [{ notes: stacks(bars.map(([n]) => LOW[n]), bars.map(([, l]) => l), 'o'), below: true, bass: true }] });
}

/** A whole scale, at home on Do or on La. */
export const homeSong = (minor: boolean): Song => song(minor ? 'minor' : 'major', read(minor ? 'l, t, d r | m f s l | l f m d | l,4' : "d r m f | s l t d' | d' l s m | d4", 60));
/** The same shape in major and in minor, from the same first pitch. */
const SHAPES = [[0, 2, 4, 2, 1, 0], [4, 2, 0, 1, 2, 0], [0, 1, 2, 4, 2, 0], [4, 5, 4, 2, 1, 0]];
export const MODE_TUNES = SHAPES.length;
export function modeTones(i: number, minor: boolean): { midi: number; at: number; len: number; key: number }[] {
  const scale = minor ? [0, 2, 3, 5, 7, 8] : [0, 2, 4, 5, 7, 9], key = minor ? 3 : 0;
  return SHAPES[i].map((d, k) => ({ midi: 60 + scale[d], at: k * .5, len: k === 5 ? 1.2 : .45, key }));
}

export const PARTS = ['Soprano', 'Alto', 'Tenor', 'Bass'];
/** Four parts in C, a chord on every half bar. */
const PIECES: [string, string, string, string][] = [
  ['m f s2 | l2 s2 | f2 r2 | m4', 'd r m2 | f2 m2 | d2 t,2 | d4', "s2 d'2 | d'2 d'2 | l2 s2 | s4", 'd2 d2 | f,2 d2 | f,2 s,2 | d4'],
  ['s s s2 | l2 f2 | m2 r2 | d4', 'm2 m2 | m2 d2 | d2 t,2 | s,4', "d'2 d'2 | d' t l2 | s2 s2 | m4", 'd2 d t, | l,2 f,2 | d2 s,2 | d4'],
  ['m2 f m | r2 m2 | l2 s2 | s4', 'd2 d2 | t,2 d2 | f2 r2 | m4', "s2 l2 | s2 s2 | d'2 t2 | d'4", 'd m f2 | s2 d2 | f2 s2 | d4'],
  ['s f m2 | f2 m2 | f m r2 | d4', 'm2 d2 | d d d2 | r2 t,2 | s,4', "d'2 l2 | l2 s2 | l2 s2 | m4", 'd2 l,2 | f,2 d2 | f,2 s,2 | d4'],
  ['m m r2 | m m f2 | m m r2 | d4', 'd2 t,2 | d2 d2 | d2 t,2 | s,4', 's2 s2 | s2 l2 | s2 s2 | m4', 'd2 s,2 | d2 f,2 | d2 s,2 | d4'],
];
export const CHOIR_PIECES = PIECES.length;
/** One part of four to sing, with the other three around it in their usual order. */
export function choirSong(i: number, part: number): Song {
  const voices = PIECES[i].map((p, k) => read(p, k < 2 ? 60 : 48).map((n) => ({ ...n, id: `${'satb'[k]}${n.id}` })));
  return song(`choir-${i}-${part}`, voices[part], { bass: part === 3, others: voices.flatMap((notes, k) => (k === part ? [] : [{ name: PARTS[k], notes, below: k > part, bass: k === 3 }])) });
}
/** One long chord with a place left in it for the singer. */
const HOLDS = [{ mine: 64, others: [48, 55, 60] }, { mine: 67, others: [48, 60, 64] }, { mine: 69, others: [53, 60, 65] }, { mine: 62, others: [43, 55, 59] }];
export const HOLD_CHORDS = HOLDS.length;
export function holdSong(i: number, grows: boolean, voice: Voice): Song {
  const { mine, others } = HOLDS[i];
  return song(`hold-${i}`, [{ id: 'n0', midi: mine - (voice === 'low' ? 12 : 0), start: 0, len: 8 }], { loudness: grows ? [{ at: 0, to: 8, sign: '<' }] : [{ at: 0, sign: 'mf' }], others: others.map((midi, k) => ({ notes: [{ id: `o${k}`, midi, start: 0, len: 8 }], below: true })) });
}
