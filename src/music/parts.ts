import type { Note, Song } from './types';
import { read, type Voice } from './library';

/** Written for two voices in C, so that every strong beat agrees. */
const base = (id: string, notes: Note[], other: Note[], below = false): Song => ({ id, name: '', createdAt: 0, bpm: 76, beats: 4, key: 0, tuning: 0, notes, others: [{ notes: other.map((n) => ({ ...n, id: `o${n.id}` })), below }] });
const home = (voice: Voice) => (voice === 'low' ? 48 : 60);

/** Two halves of two bars that fit over each other. */
const ROUNDS: [string, string][] = [
  ['d r m f | s2 m2', 'm f s l | m2 d2'],
  ['d d s s | l l s2', 'm m m m | f f m d'],
  ['s m s m | d2 d2', 'm d m d | m2 d2'],
  ['d.5 r.5 m d m | s2 s2', 'm.5 f.5 s m s | m r d2'],
  ['d m s m | d2 d2', 'm s m s | m2 d2'],
];
export const ROUND_TUNES = ROUNDS.length, ENTRY = 8;
/** The first voice sings the tune and its first half again; the second comes in two bars later. */
export function roundSong(i: number, voice: Voice, first = false): Song {
  const [a, b] = ROUNDS[i], leader = read(`${a} | ${b} | ${a}`, home(voice)), second = read(`${a} | ${b}`, home(voice)).map((n) => ({ ...n, start: n.start + ENTRY }));
  return first ? base(`round-${i}`, leader, second, true) : base(`round-${i}`, second, leader);
}

/** Lower parts, with the tune a third above or a sixth above. */
const BELOW: string[][] = [
  ['d r m f | s2 m2 | f m r2 | d4', 'm2 r2 | d r m2 | f f m r | d4', 'd m r d | r2 f2 | m s f r | d4', 'd d r m | f2 m2 | r r m r | d4'],
  ['m f s f | m2 r2 | m m f s | m4', 's2 f2 | m r m2 | f s f r | m4', 'm m f m | r2 f2 | s f m r | m4', 'r m f2 | m2 s2 | f m r r | m4'],
];
export const GAP_TUNES = 4;
const PLACE = [0, 2, 4, 5, 7, 9, 11];
export function gapSong(is: number, i: number, voice: Voice): Song {
  const low = read(BELOW[is][i], home(voice)), by = [2, 5][is];
  return base(`gap-${is}-${i}`, low, low.map((n) => { const at = PLACE.indexOf(n.midi - home(voice)) + by; return { ...n, midi: home(voice) + PLACE[at % 7] + 12 * Math.floor(at / 7) }; }));
}

/** Lower part, then the tune above it, moving in its own time and its own way. */
const DUETS: [string, string][] = [
  ['d2 d2 | f2 m2 | r2 t,2 | d4', "m s d' s | l f s2 | f r s f | m4"],
  ['m2 m2 | f2 f2 | m2 r2 | d4', "s l s m | l t d' l | s2 f2 | m4"],
  ['d r m f | m2 d2 | f m r t, | d4', "d'2 d' l | s2 m2 | l s f r | m4"],
  ['s2 s2 | l2 s2 | f2 f2 | m4', "m' r' m' r' | d'2 d'2 | l t d' l | s4"],
  ['d d m m | f f m2 | r r m m | d4', "s2 d'2 | l t d'2 | f l s2 | m4"],
];
export const DUET_TUNES = DUETS.length;
export const duetSong = (i: number, voice: Voice): Song => base(`duet-${i}`, read(DUETS[i][0], home(voice)), read(DUETS[i][1], home(voice)));
