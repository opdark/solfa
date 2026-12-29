import { PitchDetector } from 'pitchy';

export interface Frame {
  /** Centre of the frame, seconds from the start of the audio. */
  t: number;
  /** Pitch as a fractional MIDI number, or null when no clear pitch was heard. */
  midi: number | null;
  rms: number;
  clarity: number;
}

const WINDOW = 0.043;
const LOWEST = 65;
const HIGHEST = 1100;
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);
export const midiToHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class PitchTracker {
  readonly size: number;
  private detector: PitchDetector<Float32Array>;
  constructor(private rate: number) {
    this.size = Math.round(rate * WINDOW);
    this.detector = PitchDetector.forFloat32Array(this.size);
  }
  read(window: Float32Array, t: number): Frame {
    let sum = 0;
    for (let i = 0; i < window.length; i++) sum += window[i] * window[i];
    const rms = Math.sqrt(sum / window.length);
    if (rms < 0.0008) return { t, midi: null, rms, clarity: 0 };
    const [hz, clarity] = this.detector.findPitch(window, this.rate);
    const good = clarity > 0.8 && hz > LOWEST && hz < HIGHEST;
    return { t, midi: good ? hzToMidi(hz) : null, rms, clarity };
  }
}

/** Read the pitch every 10 ms through a whole recording. */
export function trackPitch(pcm: Float32Array, rate: number): Frame[] {
  const tracker = new PitchTracker(rate);
  const hop = Math.round(rate * 0.01);
  const frames: Frame[] = [];
  for (let at = 0; at + tracker.size <= pcm.length; at += hop)
    frames.push(tracker.read(pcm.subarray(at, at + tracker.size), (at + tracker.size / 2) / rate));
  return frames;
}
