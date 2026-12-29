import type { Syllable } from '../music/theory';

export type ConceptId = 'staff' | 'seven' | 'beat' | 'pitch' | 'breath' | 'letters' | 'scale' | 'eighths' | 'steps' | 'sight' | 'leaps' | 'dotted' | 'metre' | 'phrasing' | 'dynamics' | 'tuning' | 'rounds' | 'thirds' | 'bass' | 'own' | 'chords' | 'cadences' | 'minor' | 'blend' | 'any' | 'floor' | 'leading' | 'texture' | 'drums' | 'record';
export interface Concept { stage: Stage; id: ConceptId; name: string; /** What the challenge asks. */ task: string; of: number; pass: number; /** One line for each Learn page. */ learn: string[] }

export type Stage = 1 | 2 | 3 | 4 | 5 | 6;
export const STAGES: { n: Stage; name: string }[] = [
  { n: 1, name: 'Foundation' },
  { n: 2, name: 'Reader' },
  { n: 3, name: 'Melodist' },
  { n: 4, name: 'Part singer' },
  { n: 5, name: 'Ensemble singer' },
  { n: 6, name: 'A cappella arranger' },
];
export const CONCEPTS: Concept[] = [
  { stage: 1, id: 'staff', name: 'The staff', task: 'Place 8 notes', of: 8, pass: 7, learn: ['Five lines, four spaces. Count from the bottom.', 'The clef curls around line 2. Here, that is Do.', 'Each step up goes line, space, line.'] },
  { stage: 1, id: 'seven', name: 'The seven notes', task: 'Name 10 notes by eye and ear', of: 10, pass: 8, learn: ['Every note has its own place and sound.', 'The same notes in standard writing.', 'Sing each one back.'] },
  { stage: 1, id: 'beat', name: 'Beat and note length', task: 'Tap 4 rhythms', of: 4, pass: 3, learn: ['Tap with the clicks.', 'The emptier the note, the longer it lasts.', 'Press at each note. Hold for its length.'] },
  { stage: 1, id: 'pitch', name: 'Matching a pitch', task: 'Sing back 8 notes', of: 8, pass: 7, learn: ['Hum low, then high. Watch the line.', 'Listen first, then slide to the note.', 'Now listen and sing without the line.'] },
  { stage: 1, id: 'breath', name: 'Breath and posture', task: 'Hold a note for 8 beats', of: 3, pass: 3, learn: ['Stand tall, shoulders loose. Breathe low.', 'Let the air out slowly on “sss”.', 'Hold one note. Keep the line flat.'] },
  { stage: 2, id: 'letters', name: 'Letter names', task: 'Name 12 notes by letter', of: 12, pass: 10, learn: ['Seven letters, A to G, then A again.', 'The clef curls around G. Count from there.', 'Do can move. Letters stay.'] },
  { stage: 2, id: 'scale', name: 'The scale in tune', task: 'Sing 8 notes, given only Do', of: 8, pass: 6, learn: ['Mi to Fa and Ti to Do are the small steps.', 'Sing up to high Do and back down.', 'Hear Do, think the note, then sing it.'] },
  { stage: 2, id: 'eighths', name: 'Eighth notes and rests', task: 'Tap back 4 bars you hear', of: 4, pass: 3, learn: ['Two eighth notes share one beat.', 'A rest is counted, not sung.', 'Press at each note. Let go for the rests.', 'Listen to a bar, then tap it back.'] },
  { stage: 2, id: 'steps', name: 'Steps and skips', task: 'Tell steps from skips, 10 times', of: 10, pass: 8, learn: ['A step is next door. A skip misses one.', 'Hear the gap that a skip leaves.', 'Which one do you hear?'] },
  { stage: 2, id: 'sight', name: 'Singing at sight', task: 'Sing 4 new bars without stopping', of: 4, pass: 4, learn: ['Find Do, then name each note.', 'Hear Do, then think the tune with the line.', 'Now sing it. Keep going after a slip.'] },
  { stage: 3, id: 'leaps', name: 'Wide leaps', task: 'Sing 8 leaps from the staff', of: 8, pass: 6, learn: ['A leap misses more than one note.', 'Think the notes between, then leap.', 'Read the leap, then sing both notes.'] },
  { stage: 3, id: 'dotted', name: 'Dotted and tied notes', task: 'Tap 4 rhythms with dots and ties', of: 4, pass: 3, learn: ['A dot adds half the note’s length.', 'A tie joins two notes into one.', 'Press each note. Hold dots and ties.'] },
  { stage: 3, id: 'metre', name: 'Three and six time', task: 'Name the time, then tap it', of: 10, pass: 8, learn: ['The top number counts the beats in a bar.', 'Six quick beats, felt as two threes.', 'Press at each note. Lean on beat one.', 'Which time do you hear?'] },
  { stage: 3, id: 'phrasing', name: 'Phrasing', task: 'Mark 4 breaths, then sing 2 phrases', of: 6, pass: 5, learn: ['A phrase is one thought, in one breath.', 'Tap the note to breathe after.', 'Sing it. One breath for each curve.'] },
  { stage: 3, id: 'dynamics', name: 'Dynamics', task: 'Name 6 changes, then sing 3', of: 9, pass: 7, learn: ['p is soft, f is loud, m is medium.', 'Opening lines grow. Closing lines fade.', 'Hold one note: soft, then loud.', 'Now change little by little.'] },
  { stage: 4, id: 'tuning', name: 'Pure tuning', task: 'Lock 5 notes against Do', of: 5, pass: 4, learn: ['Two notes lock when the wobble stops.', 'Hold your note until it locks.', 'Only Do is given. Find your note.'] },
  { stage: 4, id: 'rounds', name: 'Rounds', task: 'Come in second and keep your place', of: 5, pass: 4, learn: ['One tune, two voices, two bars apart.', 'Sing first. The other voice follows.', 'Wait two bars, then come in.'] },
  { stage: 4, id: 'thirds', name: 'Thirds and sixths', task: 'Name 6 by ear, then sing 2', of: 8, pass: 6, learn: ['The lower part moves with the tune.', 'A third is close. A sixth is wide.', 'Sing the lower part.'] },
  { stage: 4, id: 'bass', name: 'Bass clef', task: 'Name 12 bass clef notes', of: 12, pass: 10, learn: ['The two dots sit around F.', 'Middle C sits between the two staves.', 'Name each note.'] },
  { stage: 4, id: 'own', name: 'Independence', task: 'Hold the lower part against a tune', of: 5, pass: 4, learn: ['Two parts, each going its own way.', 'Learn your part alone.', 'Now keep it against the tune.'] },
  { stage: 5, id: 'chords', name: 'Chords', task: 'Name 8 chords by ear', of: 8, pass: 6, learn: ['A chord stacks every other note.', 'Do is home. Fa opens out. Sol leans back.', 'Sing a chord one note at a time.', 'Which chord do you hear?'] },
  { stage: 5, id: 'cadences', name: 'Cadences', task: 'Tell closed from open, 8 times', of: 8, pass: 6, learn: ['Closed rests on Do. Open waits on Sol.', 'Sing the tune to its end.', 'Closed or open?'] },
  { stage: 5, id: 'minor', name: 'Minor keys', task: 'Sing 4 minor bars at sight', of: 4, pass: 4, learn: ['Major rests on Do. Minor rests on La.', 'Major or minor?', 'Hear La, then sing.'] },
  { stage: 5, id: 'blend', name: 'Blend', task: 'Sing inside 2 chords', of: 8, pass: 6, learn: ['Match the loudness of the others.', 'Match their vowel.', 'Start and stop together.', 'Grow with the others.'] },
  { stage: 5, id: 'any', name: 'Any part', task: 'Sing 2 parts of a new piece', of: 8, pass: 6, learn: ['Soprano, alto, tenor and bass.', 'Learn your part alone.', 'Now hold it among the others.'] },
  { stage: 6, id: 'floor', name: 'Bass lines', task: 'Write a bass for 8 bars', of: 8, pass: 7, learn: ['The bass sings the chord’s own name.', 'Its third below makes a smoother line.', 'Tap a bar, then choose its bass note.'] },
  { stage: 6, id: 'leading', name: 'Voice leading', task: 'Fix 5 weak notes', of: 5, pass: 4, learn: ['Keep shared notes. Move the rest by step.', 'Never move two voices in fifths.', 'Change the circled note.'] },
  { stage: 6, id: 'texture', name: 'Texture and form', task: 'Name 4 textures, then plan 3 sections', of: 7, pass: 5, learn: ['Texture is who sings, and how.', 'Which texture do you hear?', 'Start thin. Save the fullest for last.'] },
  { stage: 6, id: 'drums', name: 'Vocal percussion', task: 'Keep a pattern for 16 bars', of: 5, pass: 4, learn: ['B is the kick, Ts the hat, K the snare.', 'Read the pattern from left to right.', 'Now you, for 4 bars.'] },
  { stage: 6, id: 'record', name: 'Record and balance', task: 'Finish a four-part recording', of: 5, pass: 4, learn: ['The tune loudest, then the bass.', 'Record the tune first.', 'Add the bass over your own voice.'] },
];
/** The lesson someone is on: the one opened last, or once that is passed the next one still open. Nothing when all are passed. */
export function currentLesson(last: string, passed: ReadonlySet<string>): Concept | undefined {
  const at = Math.max(0, CONCEPTS.findIndex((c) => c.id === last));
  return [...CONCEPTS.slice(at), ...CONCEPTS].find((c) => !passed.has(c.id));
}
export const conceptOf = (id: string) => CONCEPTS.find((c) => c.id === id);

/** Do is G for reading, so it sits on line 2 where the clef curls. */
export const READ_KEY = 7, READ_DO = 67;
/** Do is C for singing, which suits most voices: C3 for low ones, C4 for high ones. */
export const SING_KEY = 0;
export const singDo = (voice: 'low' | 'high') => (voice === 'low' ? 48 : 60);
export const SCALE: { s: Syllable; name: string; up: number; feel: string }[] = [
  { s: 'do', name: 'Do', up: 0, feel: 'Home. Tunes rest here.' }, { s: 're', name: 'Re', up: 2, feel: 'Passing through.' },
  { s: 'mi', name: 'Mi', up: 4, feel: 'Bright and settled.' }, { s: 'fa', name: 'Fa', up: 5, feel: 'Heavy. Wants to sink to Mi.' },
  { s: 'sol', name: 'Sol', up: 7, feel: 'Strong and open.' }, { s: 'la', name: 'La', up: 9, feel: 'Gentle, a little sad.' },
  { s: 'ti', name: 'Ti', up: 11, feel: 'Restless. Pulls up to Do.' },
];
/** Staff places are counted in steps from the bottom line: 0 is line 1, 1 is space 1. */
export const DO_PLACE = 2;
export const placeName = (step: number) => (step % 2 ? `Space ${(step + 1) / 2}` : `Line ${step / 2 + 1}`);
export const midiAt = (step: number) => { const d = step - DO_PLACE, o = Math.floor(d / 7); return READ_DO + o * 12 + SCALE[d - o * 7].up; };
export const nameAt = (step: number) => SCALE[(((step - DO_PLACE) % 7) + 7) % 7].name;

type Random = () => number;
const shuffle = <T,>(list: T[], rnd: Random): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export interface PlaceQuestion { ask: string; step: number }
export function placeQuestions(rnd: Random = Math.random): PlaceQuestion[] {
  const lines = shuffle([0, 2, 4, 6, 8], rnd).slice(0, 3), spaces = shuffle([1, 3, 5, 7], rnd).slice(0, 2);
  return shuffle([...[...lines, ...spaces].map((step) => ({ ask: placeName(step), step })), { ask: 'Do', step: DO_PLACE }, { ask: 'One step above Do', step: DO_PLACE + 1 }, { ask: 'One step below Do', step: DO_PLACE - 1 }], rnd);
}
export interface NameQuestion { by: 'eye' | 'ear'; note: number }
/** Six by eye, four by ear, covering all seven notes, and never the same answer twice in a row. */
export function nameQuestions(rnd: Random = Math.random): NameQuestion[] {
  const all = shuffle([0, 1, 2, 3, 4, 5, 6], rnd), eye = all.slice(0, 6), ear = [all[6], ...shuffle(eye, rnd)].slice(0, 4);
  let out: NameQuestion[];
  do out = shuffle([...eye.map((note) => ({ by: 'eye' as const, note })), ...ear.map((note) => ({ by: 'ear' as const, note }))], rnd); while (out.some((q, i) => i > 0 && q.note === out[i - 1].note));
  return out;
}
/** Two bars each, using only whole, half and quarter notes, from easier to harder. */
const RHYTHMS: number[][][] = [
  [[1, 1, 1, 1, 4], [2, 2, 4], [4, 2, 2]],
  [[2, 2, 1, 1, 1, 1], [1, 1, 1, 1, 2, 2], [4, 1, 1, 1, 1]],
  [[1, 1, 2, 4], [2, 1, 1, 4], [2, 1, 1, 2, 2]],
  [[1, 1, 2, 2, 1, 1], [1, 2, 1, 4], [2, 1, 1, 1, 1, 2]],
];
export const rhythmQuestions = (rnd: Random = Math.random): number[][] => RHYTHMS.map((level) => level[Math.floor(rnd() * level.length)]);
/** Lengths in order. A minus sign means a rest. */
export const timed = (lengths: number[]) => { let start = 0; return lengths.flatMap((l) => { const n = { start, len: Math.abs(l) }; start += n.len; return l > 0 ? [n] : []; }); };
/** Eight notes from Do to La, starting on Do, moving to a different note each time. */
export function pitchQuestions(rnd: Random = Math.random): number[] {
  const out = [0];
  while (out.length < 8) { const n = Math.floor(rnd() * 6); if (n !== out[out.length - 1]) out.push(n); }
  return out;
}

/** Letters by staff place, with one sharp, one flat or neither at the clef. */
export type Signature = -1 | 0 | 1;
const LETTER = ['E', 'F', 'G', 'A', 'B', 'C', 'D'], ABOVE_E = [0, 1, 3, 5, 7, 8, 10];
const altered = (step: number, sig: Signature) => (sig === 1 && LETTER[step % 7] === 'F' ? 1 : sig === -1 && LETTER[step % 7] === 'B' ? -1 : 0);
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const letterAt = (step: number, sig: Signature = 0) => LETTER[step % 7] + ['♭', '', '♯'][altered(step, sig) + 1];
export const letterMidi = (step: number, sig: Signature = 0) => 64 + ABOVE_E[step % 7] + 12 * Math.floor(step / 7) + altered(step, sig);
/** Do on each of three letters: its pitch class, its place on the staff and its signature. */
export const DO_ON = { C: { key: 0, place: 5, sig: 0 }, F: { key: 5, place: 1, sig: -1 }, G: { key: 7, place: 2, sig: 1 } } as const;

const noRepeat = <T,>(make: () => T[], same: (a: T, b: T) => boolean): T[] => { let out: T[]; do out = make(); while (out.some((q, i) => i > 0 && same(q, out[i - 1]))); return out; };
/** Every place on the staff once, and three of them again. */
export function letterQuestions(rnd: Random = Math.random): number[] {
  const all = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return noRepeat(() => shuffle([...all, ...shuffle(all, rnd).slice(0, 3)], rnd), (a, b) => a === b);
}
/** Re to Ti, each at least once. Do itself is given, and high Do can't be told from it when any octave counts. */
export function findQuestions(rnd: Random = Math.random): number[] {
  const all = [1, 2, 3, 4, 5, 6];
  return noRepeat(() => shuffle([...all, ...shuffle(all, rnd).slice(0, 2)], rnd), (a, b) => a === b);
}
/** One bar each, from easier to harder. */
const ECHOES: number[][][] = [
  [[1, 1, .5, .5, 1], [.5, .5, 1, 1, 1], [1, .5, .5, 1, 1]],
  [[1, -1, 1, 1], [1, 1, -1, 1], [2, -1, 1]],
  [[.5, .5, 1, .5, .5, 1], [1, .5, .5, .5, .5, 1], [.5, .5, .5, .5, 2]],
  [[.5, .5, -1, .5, .5, 1], [1, -1, .5, .5, 1], [.5, .5, 1, -1, 1]],
];
export const echoQuestions = (rnd: Random = Math.random): number[][] => ECHOES.map((l) => l[Math.floor(rnd() * l.length)]);

export const MOVES = ['Step up', 'Step down', 'Skip up', 'Skip down'];
const BY = [1, -1, 2, -2];
export interface Move { by: 'eye' | 'ear'; from: number; to: number; /** Place in MOVES. */ is: number }
export function moveOf(is: number, by: Move['by'], rnd: Random = Math.random): Move {
  const d = BY[is], low = Math.max(0, -d), high = Math.min(6, 6 - d), from = low + Math.floor(rnd() * (high - low + 1));
  return { by, from, to: from + d, is };
}
/** Every kind at least twice, half of them by eye and half by ear. */
export function moveQuestions(rnd: Random = Math.random): Move[] {
  const kinds = shuffle([0, 1, 2, 3, 0, 1, 2, 3, Math.floor(rnd() * 4), Math.floor(rnd() * 4)], rnd), by = shuffle(['eye', 'eye', 'eye', 'eye', 'eye', 'ear', 'ear', 'ear', 'ear', 'ear'] as const, rnd);
  return kinds.map((k, i) => moveOf(k, by[i], rnd));
}

/** The scale up to high Do, counted from 0 to 7. */
export const noteUp = (i: number) => (i === 7 ? 12 : SCALE[i].up);
export const noteName = (i: number) => (i === 7 ? 'high Do' : SCALE[i].name);
export interface Leap { from: number; to: number }
/** Everything from Do to high Do that is at least four notes wide. */
const LEAPS: Leap[] = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((from) => [0, 1, 2, 3, 4, 5, 6, 7].filter((to) => Math.abs(to - from) >= 3 && ![from, to].includes(6)).map((to) => ({ from, to })));
/** Four up and four down, one of them a whole octave, all different. */
export function leapQuestions(rnd: Random = Math.random): Leap[] {
  const wide = rnd() < .5 ? { from: 0, to: 7 } : { from: 7, to: 0 }, rest = shuffle(LEAPS.filter((l) => Math.abs(l.to - l.from) < 7), rnd), up = wide.to > 0;
  return shuffle([wide, ...rest.filter((l) => l.to > l.from).slice(0, up ? 3 : 4), ...rest.filter((l) => l.to < l.from).slice(0, up ? 4 : 3)], rnd);
}
/** Two bars each: dots, quick dots, ties, then both. */
const DOTTED: number[][][] = [
  [[3, 1, 2, 2], [2, 2, 3, 1], [3, 1, 4]],
  [[1.5, .5, 2, 1, 1, 2], [1.5, .5, 1, 1, 4], [1, 1, 1.5, .5, 4]],
  [[2, 1, 2, 1, 2], [1, 1, 1, 2, 1, 2], [3, 3, 2]],
  [[1.5, .5, 1, 2, 1, 2], [1, 1.5, .5, 3, 2], [2, 1.5, 1.5, 1, 2]],
];
export const dottedQuestions = (rnd: Random = Math.random): number[][] => DOTTED.map((l) => l[Math.floor(rnd() * l.length)]);
export const TIMES = ['3/4', '4/4', '6/8'];
export interface Metre { lengths: number[]; six: boolean }
const THREE = [[2, 1, 1, 1, 1], [1, 2, 3], [1.5, .5, 1, 3], [1, 1, 1, 2, 1]], SIX = [[1.5, .5, .5, .5, 3], [1, .5, 1, .5, 1.5, 1.5], [.5, .5, .5, 1.5, 3], [1, .5, 1.5, 1, .5, 1.5]];
/** Each time twice by ear, then two bars to tap, twice in each. */
export function metreQuestions(rnd: Random = Math.random): { ear: number[]; tap: Metre[] } {
  return { ear: noRepeat(() => shuffle([0, 1, 2, 0, 1, 2], rnd), (a, b) => a === b), tap: [...shuffle(THREE, rnd).slice(0, 2).map((lengths) => ({ lengths, six: false })), ...shuffle(SIX, rnd).slice(0, 2).map((lengths) => ({ lengths, six: true }))] };
}
export const SIGNS = [{ sign: 'p', name: 'Soft' }, { sign: 'f', name: 'Loud' }, { sign: '<', name: 'Grows' }, { sign: '>', name: 'Fades' }] as const;
export const signQuestions = (rnd: Random = Math.random): number[] => noRepeat(() => shuffle([0, 1, 2, 3, ...shuffle([0, 1, 2, 3], rnd).slice(0, 2)], rnd), (a, b) => a === b);
/** Some of the tunes, by number, all different. */
export const pickSome = (of: number, n: number, rnd: Random = Math.random): number[] => shuffle(Array.from({ length: of }, (_, i) => i), rnd).slice(0, n);

/** Where each note rings against Do, in hundredths of a half step. A pure Mi is lower than a piano's. */
export const PURE: Record<number, number> = { 0: 0, 1: 204, 2: 386, 3: 498, 4: 702, 5: 884, 7: 1200 };
/** Sol rings most clearly, so it comes first. */
export const lockQuestions = (rnd: Random = Math.random): number[] => [4, ...shuffle([7, 2, 3, 5], rnd)];
export const GAPS = ['Third', 'Sixth'], GAP_BY = [2, 5];
export interface Gap { /** Place in GAPS. */ is: number; low: number }
/** A place on the scale that may lie above high Do. */
export const scaleUp = (i: number) => SCALE[i % 7].up + 12 * Math.floor(i / 7);
/** Three of each by ear, never the same pair twice. */
export function gapQuestions(rnd: Random = Math.random): Gap[] {
  return shuffle([0, 1].flatMap((is) => shuffle([0, 1, 2, 3, 4], rnd).slice(0, 3).map((low) => ({ is, low }))), rnd);
}
/** The bass staff, counted from its bottom line, G. Carried on upwards it meets middle C at 10 and the treble staff at 12. */
export const MIDDLE_C = 10;
export const bassLetter = (step: number) => letterAt(step + 2);
export const bassMidi = (step: number) => letterMidi(step + 2) - 24;

/** Chords by the note they are built on: Do, Fa and Sol. */
export const CHORDS = [{ name: 'Do', on: 0, notes: [0, 4, 7] }, { name: 'Fa', on: 5, notes: [5, 9, 12] }, { name: 'Sol', on: 7, notes: [7, 11, 14] }];
/** Every chord at least twice, never the same one twice in a row. */
export const chordQuestions = (rnd: Random = Math.random): number[] => noRepeat(() => shuffle([0, 0, 1, 1, 2, 2, ...shuffle([0, 1, 2], rnd).slice(0, 2)], rnd), (a, b) => a === b);
export interface Ending { /** Which phrase, by number. */ tune: number; open: boolean }
/** Every phrase with both of its endings, mixed. */
export const endingQuestions = (tunes: number, rnd: Random = Math.random): Ending[] => noRepeat(() => shuffle(Array.from({ length: tunes }).flatMap((_, tune) => [{ tune, open: false }, { tune, open: true }]), rnd), (a, b) => a.tune === b.tune);
