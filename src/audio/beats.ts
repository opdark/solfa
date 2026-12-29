/** One percussive sound: when it began, and which of the three it is most like. */
export interface Hit { at: number; is: 'B' | 'Ts' | 'K' }

const HOP = 0.004;
/** Finds kicks, hats and snares made with the mouth: a low thump, a bright hiss, or a crack in between. */
export function findBeats(pcm: Float32Array, rate: number): Hit[] {
  // Three bands, by simple one-pole filters run twice.
  const low = 1 - Math.exp((-2 * Math.PI * 220) / rate), top = 1 - Math.exp((-2 * Math.PI * 4500) / rate), hop = Math.round(HOP * rate), n = Math.floor(pcm.length / hop);
  const bands = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < n * hop; i++) {
    const x = pcm[i]; a += low * (x - a); b += low * (a - b); c += top * (x - c); d += top * (c - d);
    const k = Math.floor(i / hop), mid = d - b, high = x - d; bands[0][k] += b * b; bands[1][k] += mid * mid; bands[2][k] += high * high;
  }
  const energy = Array.from({ length: n }, (_, k) => bands[0][k] + bands[1][k] + bands[2][k]), loud = [...energy].sort((x, y) => x - y)[Math.floor(n * .97)] || 0, floor = Math.max(1e-7 * hop, loud * .035);
  const smooth = energy.map((_, k) => { let s = 0, m = 0; for (let j = k; j < Math.min(n, k + 4); j++) { s += energy[j]; m++; } return s / m; });
  const out: Hit[] = []; let last = -99;
  for (let k = 8; k < n; k++) {
    if (smooth[k] < floor || k - last < .085 / HOP) continue;
    // A new sound stands well above the moment before it.
    let before = 0; for (let j = k - 8; j < k - 2; j++) before += energy[j] / 6;
    if (smooth[k] < before * 4) continue;
    let from = k; while (from < Math.min(n - 1, k + 5) && energy[from] < smooth[k] * .3) from++;
    const sum = bands.map((v) => { let s = 0; for (let j = from; j < Math.min(n, from + 15); j++) s += v[j]; return s; }), all = sum[0] + sum[1] + sum[2];
    out.push({ at: from * HOP, is: sum[0] > all * .45 ? 'B' : sum[2] > all * .6 ? 'Ts' : 'K' }); last = from;
  }
  return out;
}

/** The app's own mouth drums. */
export function drum(ctx: BaseAudioContext, out: AudioNode, is: 'B' | 'Ts' | 'K', at: number) {
  const g = ctx.createGain(); g.connect(out);
  if (is === 'B') {
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(52, at + .09); o.connect(g);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.9, at + .004); g.gain.exponentialRampToValueAtTime(.001, at + .17); o.start(at); o.stop(at + .18); return;
  }
  const len = is === 'Ts' ? .07 : .13, buffer = ctx.createBuffer(1, Math.ceil(len * ctx.sampleRate), ctx.sampleRate), x = buffer.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = buffer; f.type = is === 'Ts' ? 'highpass' : 'bandpass'; f.frequency.value = is === 'Ts' ? 7000 : 1700; f.Q.value = is === 'Ts' ? .7 : .8; s.connect(f); f.connect(g);
  g.gain.setValueAtTime(is === 'Ts' ? .35 : .8, at); g.gain.exponentialRampToValueAtTime(.001, at + len); s.start(at);
}
