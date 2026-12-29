/** A simulated singer: harmonics, vibrato, scoops, uneven timing, consonants, breath noise and tuning drift. */
export interface Style {
  low?: boolean; vibrato?: number; scoop?: number; jitter?: number; cents?: number; tuning?: number; noise?: number;
  sound?: 'la' | 'doo' | 'hum'; speed?: number; late?: number; seed?: number;
  /** Slow drift in semitones on notes of two beats or more. */ waver?: number;
}
export type Tune = [midi: number, start: number, len: number][];

export function random(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function sing(tune: Tune, bpm: number, rate = 44100, style: Style = {}) {
  const { low, vibrato = 0.25, scoop = 0.8, jitter = 0.03, cents = 12, tuning = 0, noise = 0.004, sound = 'la', speed = 1, late = 0.1, seed = 1, waver = 0 } = style;
  const rnd = random(seed), wobble = (a: number) => (rnd() * 2 - 1) * a;
  const beat = 60 / bpm / speed, zero = 4 * (60 / bpm);
  const total = zero + Math.max(0, late) + (tune[tune.length - 1][1] + tune[tune.length - 1][2] + 1.5) * beat;
  const pcm = new Float32Array(Math.ceil(total * rate));
  for (let i = 0; i < pcm.length; i++) pcm[i] = wobble(noise);
  const starts = tune.map(([, s]) => zero + late + s * beat + wobble(jitter));
  tune.forEach(([midi, s, len], k) => {
    const from = starts[k];
    const joined = k + 1 < tune.length && Math.abs(tune[k + 1][1] - s - len) < 0.01;
    const to = joined ? starts[k + 1] - (sound === 'doo' ? 0.05 : 0) : from + len * beat * 0.9;
    const target = midi - (low ? 12 : 0) + tuning + wobble(cents / 100);
    let phase = 0;
    for (let i = Math.floor(from * rate); i < to * rate && i < pcm.length; i++) {
      const t = i / rate - from, left = to - i / rate;
      const v = vibrato * Math.sin(2 * Math.PI * 5.4 * t) * Math.min(1, Math.max(0, (t - 0.15) / 0.2));
      const pitch = target + v + (len >= 2 ? waver * Math.sin(2 * Math.PI * 0.9 * t) : 0) - scoop * Math.exp(-t / 0.035);
      phase += (440 * Math.pow(2, (pitch - 69) / 12)) / rate;
      const consonant = sound === 'la' ? 0.3 + 0.7 * Math.min(1, t / 0.06) : sound === 'doo' ? Math.min(1, t / 0.03) : Math.min(1, t / 0.05);
      const release = joined ? (sound === 'la' ? Math.min(1, 0.3 + left / 0.05) : Math.min(1, left / 0.03)) : Math.min(1, left / 0.08);
      let x = 0;
      for (let h = 1; h <= 8; h++) x += (Math.sin(2 * Math.PI * h * phase) * (sound === 'hum' ? Math.pow(h, -2) : Math.pow(h, -1.1)));
      pcm[i] += x * 0.12 * Math.max(0, consonant) * Math.max(0, release) * (1 + wobble(0.05));
    }
  });
  return { pcm, zero, rate };
}

export const SUNDAY: Tune = [[67, 0, 1], [71, 1, 1], [74, 2, 2], [76, 4, 1], [74, 5, 1], [71, 6, 2], [72, 8, 1], [71, 9, .5], [69, 9.5, .5], [71, 10, 1], [69, 11, 1], [67, 12, 4]];
export const TWINKLE: Tune = [[60, 0, 1], [60, 1, 1], [67, 2, 1], [67, 3, 1], [69, 4, 1], [69, 5, 1], [67, 6, 2], [65, 8, 1], [65, 9, 1], [64, 10, 1], [64, 11, 1], [62, 12, 1], [62, 13, 1], [60, 14, 2]];
export const ODE: Tune = [[66, 0, 1], [66, 1, 1], [67, 2, 1], [69, 3, 1], [69, 4, 1], [67, 5, 1], [66, 6, 1], [64, 7, 1], [62, 8, 1], [62, 9, 1], [64, 10, 1], [66, 11, 1], [66, 12, 1.5], [64, 13.5, .5], [64, 14, 2]];
export const RESTS: Tune = [[65, 0, 1], [69, 2, 1], [72, 4, 2], [70, 7, 1], [69, 8, .5], [70, 8.5, .5], [69, 9, 1], [67, 10, 1], [65, 12, 3]];
