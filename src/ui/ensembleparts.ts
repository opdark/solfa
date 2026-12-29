import { CHORDS, type Ending } from '../lessons/content';
import type { Tone } from '../audio/drill';
import { endingSong, modeTones } from '../music/choir';
import { sounded } from '../music/theory';

export const ENDS = ['Closed', 'Open'], MODES = ['Major', 'Minor'];
const SOFT: [number, number] = [.45, .45];
/** The Do chord first, so there is a home to measure from, then the one to name. */
export const chordTones = (i: number): Tone[] => [0, i].flatMap((c, k) => [CHORDS[c].on - 12, ...CHORDS[c].notes].map((up) => ({ midi: 60 + up, at: k * 1.5, len: k ? 1.8 : 1.1, vol: SOFT })));
export function endingTones({ tune, open }: Ending): Tone[] {
  const s = endingSong(tune, open), beat = .42;
  return [...s.notes.map((n) => ({ midi: n.midi, at: n.start * beat, len: n.len * beat - .05, vol: [.8, .8] as [number, number] })), ...sounded(s.others![0].notes).map((n) => ({ midi: n.midi, at: n.start * beat, len: n.len * beat - .05, vol: [.3, .3] as [number, number] }))];
}
export const modeQuestionTones = ({ tune, minor }: { tune: number; minor: boolean }): Tone[] => modeTones(tune, minor);
