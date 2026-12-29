import type { Note } from './types';

export type Syllable = 'do' | 're' | 'mi' | 'fa' | 'sol' | 'la' | 'ti';
export const SYLLABLES: Syllable[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

/** Letter of Do for each pitch class, and sharps (+) or flats (-) in its key signature. */
const TONIC = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const SIGNATURE = [0, -5, 2, -3, 4, -1, -6, 1, -4, 3, -2, 5];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];

/** For each semitone above Do: scale degree, and the name sung for it. */
const DEGREE: [number, string][] = [
  [0, 'Do'], [0, 'Di'], [1, 'Re'], [2, 'Me'], [2, 'Mi'], [3, 'Fa'],
  [3, 'Fi'], [4, 'Sol'], [4, 'Si'], [5, 'La'], [6, 'Te'], [6, 'Ti'],
];

/** Every pitch on its own, with chords taken apart. */
export const sounded = (notes: Note[]): Note[] => notes.flatMap((n) => [n, ...(n.with ?? []).map((midi) => ({ ...n, midi }))]);
const mod = (n: number, m: number) => ((n % m) + m) % m;
/** The counts of a bar: how long each one is in beats, how many there are, and how often one is strong. */
export const countsOf = (song: { beats: number; six?: boolean }) => (song.six ? { step: .5, per: 6, strong: 3 } : { step: 1, per: song.beats, strong: song.beats });
export const signatureOf = (key: number) => SIGNATURE[key];
const accidentalSign = (n: number) => (n === 0 ? '' : n > 0 ? '♯' : '♭');

/** Sharps or flats each letter carries in this key. */
export function signatureByLetter(key: number): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  const n = SIGNATURE[key];
  (n > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, Math.abs(n)).forEach((l) => (out[l] = Math.sign(n)));
  return out;
}

export function keyName(key: number): string {
  const letter = TONIC[key];
  return LETTERS[letter] + accidentalSign(signatureByLetter(key)[letter]);
}

export interface Pitch {
  syllable: Syllable;
  /** Name to show and sing, including raised and lowered notes such as Fi or Te. */
  name: string;
  /** Staff position counted from the bottom line of the treble staff, before any octave shift. */
  step: number;
  letter: number;
  /** Sharps (+) or flats (-) on the letter itself. */
  accidental: number;
  letterName: string;
}

export function pitchOf(midi: number, key: number): Pitch {
  const rel = midi - 12 - key;
  const octave = Math.floor(rel / 12);
  const [degree, name] = DEGREE[mod(rel, 12)];
  const diatonic = octave * 7 + TONIC[key] + degree;
  const letter = mod(diatonic, 7);
  const accidental = mod(midi - NATURAL[letter] + 6, 12) - 6;
  return {
    syllable: SYLLABLES[degree], name, letter, accidental,
    step: diatonic - 30,
    letterName: LETTERS[letter] + (Math.abs(accidental) === 2 ? accidentalSign(accidental).repeat(2) : accidentalSign(accidental)),
  };
}

/** Octaves to add when writing, so low voices still sit on the treble staff. */
export function octaveShift(notes: Note[], key: number): number {
  if (!notes.length) return 0;
  const steps = notes.map((n) => pitchOf(n.midi, key).step).sort((a, b) => a - b);
  const middle = (steps[0] + steps[steps.length - 1]) / 2;
  let shift = Math.round((4 - middle) / 7);
  // Stay at the sung octave when it already reads comfortably.
  if (steps[0] >= -2 && steps[steps.length - 1] <= 10) shift = 0;
  return shift;
}

/** The next note of the scale above or below. */
export function moveByStep(midi: number, key: number, direction: 1 | -1): number {
  let m = midi + direction;
  while (!MAJOR.includes(mod(m - key, 12))) m += direction;
  return m;
}

const PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];

/** Find Do: the major key whose scale best fits how long each pitch was sung. */
export function findKey(notes: Pick<Note, 'midi' | 'len'>[]): number {
  if (!notes.length) return 0;
  const weight = new Array(12).fill(0);
  notes.forEach((n) => (weight[mod(n.midi, 12)] += Math.min(n.len, 4)));
  const total = weight.reduce((a, b) => a + b, 0);
  const last = mod(notes[notes.length - 1].midi, 12);
  const first = mod(notes[0].midi, 12);
  let best = 0, bestScore = -Infinity;
  for (let key = 0; key < 12; key++) {
    let score = 0;
    for (let i = 0; i < 12; i++) {
      const outside = !MAJOR.includes(i);
      score += (weight[mod(key + i, 12)] / total) * (PROFILE[i] - (outside ? 6 : 0));
    }
    // Tunes usually end on Do, and often begin on Do or Sol.
    if (last === key) score += 1.2;
    if (first === key) score += 0.5;
    else if (first === mod(key + 7, 12)) score += 0.2;
    if (score > bestScore) { bestScore = score; best = key; }
  }
  return best;
}
