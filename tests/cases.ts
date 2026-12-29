import { transcribe } from '../src/audio/transcribe';
import { sing, SUNDAY, TWINKLE, ODE, RESTS, type Style, type Tune } from './voice';

export const TUNES: [string, Tune, number][] = [['Sunday tune', SUNDAY, 7], ['Twinkle', TWINKLE, 0], ['Ode to Joy', ODE, 2], ['with rests', RESTS, 5]];
export const STYLES: [string, Style][] = [
  ['clean hum', { sound: 'doo', vibrato: 0, scoop: 0, jitter: 0, cents: 0 }],
  ['la, light vibrato', { sound: 'la' }],
  ['doo, low voice', { sound: 'doo', low: true }],
  ['la, low voice, wide vibrato', { sound: 'la', low: true, vibrato: 0.5 }],
  ['singer 40 cents flat', { tuning: -0.4 }],
  ['rushing 8%', { speed: 1.08, sound: 'doo' }],
  ['dragging 7%', { speed: 0.93 }],
  ['beginner: loose pitch and timing', { cents: 28, jitter: 0.05, scoop: 1.5, seed: 5 }],
  ['noisy room', { noise: 0.03 }],
  ['long delay', { late: 0.22 }],
  ['comes in half a beat late', { late: 0.34 }],
  ['comes in half a beat early', { late: -0.34, sound: 'doo' }],
  ['comes in a whole beat early', { late: -0.6 }],
];

export function score(tune: Tune, style: Style, bpm = 88) {
  const { pcm, rate, zero } = sing(tune, bpm, 44100, style);
  const got = transcribe(pcm, rate, bpm, zero, 4);
  const shift = style.low ? 12 : 0;
  const rightAt = (d: number) => tune.filter(([m, s, l]) => got.notes.some((n) => n.midi + shift + d === m && n.start === s && n.len === l)).length;
  const right = rightAt(0);
  // A voice about halfway between two keys may fairly be written in either, as long as the whole tune moves together.
  return { got, right, inEitherKey: Math.max(right, ...(Math.abs(style.tuning ?? 0) >= 0.4 ? [rightAt(1), rightAt(-1)] : [])), text: got.notes.map((n) => `${n.midi + shift}@${n.start}+${n.len}`).join(' ') };
}

/** Many random singers: share of notes with the right pitch, start and length. */
export function crowd(from: number, to: number) {
  let right = 0, total = 0;
  for (let seed = from; seed <= to; seed++) {
    const [, tune] = TUNES[seed % 4];
    right += score(tune, { seed: seed * 77, sound: seed % 3 ? 'la' : 'doo', low: seed % 2 === 0, cents: 22, jitter: 0.04, scoop: 1.2, vibrato: 0.35, tuning: ((seed % 9) - 4) / 10, speed: 0.95 + (seed % 5) / 40 }, 70 + (seed % 6) * 8).inEitherKey;
    total += tune.length;
  }
  console.log(`singers ${from}-${to}, fully right: ${right} of ${total}`);
  return right / total;
}
