import { midiToHz } from './pitch';
import type { Syllable } from '../music/theory';

const MOUTH: Record<Syllable, [number, number]> = { do: [430, 820], re: [480, 1900], mi: [320, 2400], fa: [760, 1250], sol: [450, 850], la: [760, 1250], ti: [320, 2400] };

/** A simple sung tone, shaped by the vowel of the syllable. */
export function singNote(ctx: BaseAudioContext, out: AudioNode, syllable: Syllable, midi: number, at: number, seconds: number) {
  const len = Math.max(0.09, seconds), end = at + len;
  const env = ctx.createGain(); env.connect(out);
  env.gain.setValueAtTime(0, at); env.gain.linearRampToValueAtTime(0.3, at + 0.012);
  env.gain.setValueAtTime(0.3, end - 0.05); env.gain.linearRampToValueAtTime(0, end);
  const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = midiToHz(midi);
  const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 500;
  const soft = ctx.createGain(); soft.gain.value = 0.35;
  osc.connect(body); body.connect(soft); soft.connect(env);
  for (const hz of MOUTH[syllable]) {
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = hz; band.Q.value = 5;
    osc.connect(band); band.connect(env);
  }
  osc.start(at); osc.stop(end + 0.02);
}

/** Count-in click, pitched above any singing voice so it is never mistaken for a note. */
export function click(ctx: AudioContext, at: number, strong: boolean, out: AudioNode = ctx.destination) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.frequency.value = strong ? 2600 : 1900; osc.connect(gain); gain.connect(out);
  gain.gain.setValueAtTime(0.25, at); gain.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
  osc.start(at); osc.stop(at + 0.05);
}

/** Time sound takes to leave the speaker. */
export const speakerDelay = (ctx: AudioContext) => ctx.outputLatency || ctx.baseLatency || 0;
