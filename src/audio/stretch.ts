/**
 * Plays a recording faster without raising its pitch: short overlapping slices are laid closer
 * together, each nudged by a few milliseconds so its wave lines up with the one before.
 */
export function stretch(pcm: Float32Array<ArrayBuffer>, rate: number, speed: number): Float32Array<ArrayBuffer> {
  if (speed === 1) return pcm;
  // Slices of 40 ms, half overlapping. The search spans a full wave of the lowest singing voice.
  const hop = Math.round(rate * .02), reach = Math.round(rate * .009), coarse = Math.max(1, Math.round(rate / 11025)), out = new Float32Array(Math.ceil(pcm.length / speed));
  const fade = Float32Array.from({ length: hop }, (_, i) => .5 - .5 * Math.cos((Math.PI * (i + .5)) / hop)), at = (i: number) => (i >= 0 && i < pcm.length ? pcm[i] : 0);
  const likeness = (a: number, b: number, step: number) => { let dot = 0, size = 1e-9; for (let i = 0; i < hop; i += step) { const x = at(b + i); dot += at(a + i) * x; size += x * x; } return dot / Math.sqrt(size); };
  let last = -hop;
  for (let k = -1; k * hop < out.length; k++) {
    // The middle of each slice stays at its own moment, so the line on the staff still matches.
    const ideal = Math.round((k + 1) * hop * speed) - hop, follows = last + hop;
    let best = ideal, score = -Infinity;
    const look = (from: number, to: number, step: number, detail: number) => { for (let p = from; p <= to; p += step) { const s = likeness(follows, p, detail); if (s > score) { score = s; best = p; } } };
    if (k >= 0) { look(ideal - reach, ideal + reach, coarse, coarse); const near = best; score = -Infinity; look(near - coarse, near + coarse, 1, coarse); }
    for (let i = 0; i < hop; i++) {
      const a = k * hop + i, b = a + hop;
      if (a >= 0 && a < out.length) out[a] += at(best + i) * fade[i];
      if (b < out.length) out[b] += at(best + hop + i) * fade[hop - 1 - i];
    }
    last = best;
  }
  return out;
}
