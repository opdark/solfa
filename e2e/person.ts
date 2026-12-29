/** Stands in for a person: hears the app's own sounds, sings them back into the microphone, and taps along with the clicks. */
export function person() {
  const w = window as unknown as { tones: number[]; sing: { on: boolean; shift: number; len: number; after: number }; taps: number[] | null; /** Sung after the count-in: pitch, start and length in beats, and how loud it begins and ends. */ tune: number[][] | null; /** Mouth drums, half a beat apart, after the clicks. */ drums: string[] | null; bpm: number; count: number; /** Tap back whatever rhythm is heard, one bar later. */ echo: boolean; say: (midi: number, seconds: number, loud?: [number, number], wait?: number) => void };
  w.tones = []; w.sing = { on: false, shift: 0, len: 2.3, after: 1.5 }; w.taps = null; w.tune = null; w.drums = null; w.bpm = 72; w.count = 4; w.echo = false; w.say = (m, s, loud, wait = 0) => voice?.(440 * 2 ** ((m - 69) / 12), wait, s, loud);
  let voice: ((hz: number, delay: number, len: number, loud?: [number, number]) => void) | undefined, mouth: ((is: string, delay: number) => void) | undefined;
  if (!navigator.mediaDevices) return;
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext(), out = ctx.createMediaStreamDestination(); await ctx.resume();
    voice = (hz, delay, len, [soft, hard] = [.3, .3]) => { const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + delay; o.type = 'triangle'; o.frequency.value = hz; o.connect(g); g.connect(out); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(soft, at + .05); g.gain.linearRampToValueAtTime(hard, at + len - .08); g.gain.linearRampToValueAtTime(0, at + len); start.call(o, at); o.stop(at + len); };
    const noise = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    mouth = (is, delay) => {
      const at = ctx.currentTime + delay, g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(.5, at); g.gain.exponentialRampToValueAtTime(.001, at + .09);
      if (is === 'B') { const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(60, at + .08); o.connect(g); start.call(o, at); o.stop(at + .1); return; }
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = is === 'K' ? 'bandpass' : 'highpass'; f.frequency.value = is === 'K' ? 1500 : 7500; s.connect(f); f.connect(g); s.start(at);
    };
    return out.stream;
  };
  // Presses the pad one bar after each note it hears, for as long.
  const stop = OscillatorNode.prototype.stop, began = new WeakMap<AudioScheduledSourceNode, number>();
  OscillatorNode.prototype.stop = function (when = 0) {
    if (w.echo && this.type === 'sawtooth') {
      const ctx = this.context, from = began.get(this)! + 240 / w.bpm, to = from + (when - began.get(this)!) * .85, todo: [number, string][] = [[from, 'keydown'], [to, 'keyup']];
      const tick = () => { while (todo.length && ctx.currentTime >= todo[0][0]) dispatchEvent(new KeyboardEvent(todo.shift()![1], { key: ' ' })); if (todo.length) requestAnimationFrame(tick); }; tick();
    }
    return stop.call(this, when);
  };
  const start = OscillatorNode.prototype.start, counted = new WeakSet<BaseAudioContext>();
  OscillatorNode.prototype.start = function (when = 0) {
    began.set(this, when);
    if (this.type === 'sine' && this.frequency.value > 500 && w.drums && !counted.has(this.context)) {
      counted.add(this.context); const ctx = this.context, half = 30 / 100, zero = when + 8 * half + .05, left = w.drums.map((is, i) => ({ is, at: zero + i * half })).filter((x) => x.is);
      const timer = setInterval(() => { while (left.length && left[0].at < ctx.currentTime + .2) { const n = left.shift()!; mouth?.(n.is, Math.max(0, n.at - ctx.currentTime)); } if (!left.length || ctx.state === 'closed') clearInterval(timer); }, 40);
    } else if (this.type === 'sine' && this.frequency.value > 500 && w.tune && !counted.has(this.context)) {
      // The voice has a clock of its own, which can slip, so each note is lined up with the app's clock just before it is sung.
      counted.add(this.context); const ctx = this.context, beat = 60 / w.bpm, zero = when + w.count * beat + .08, left = w.tune.map(([m, s, l, soft = .3, hard = soft]) => ({ m, loud: [soft, hard] as [number, number], at: zero + s * beat, len: l * beat - .05 }));
      const timer = setInterval(() => { while (left.length && left[0].at < ctx.currentTime + .3) { const n = left.shift()!; voice?.(440 * 2 ** ((n.m - 69) / 12), Math.max(0, n.at - ctx.currentTime), n.len, n.loud); } if (!left.length || ctx.state === 'closed') clearInterval(timer); }, 40);
    } else if (this.type === 'sawtooth') { w.tones.push(this.frequency.value); if (w.sing.on) voice?.(this.frequency.value * 2 ** (w.sing.shift / 12), Math.max(0, when - this.context.currentTime) + w.sing.after, w.sing.len); }
    else if (this.type === 'sine' && w.taps && !counted.has(this.context)) {
      counted.add(this.context);
      const ctx = this.context, beat = 60 / w.bpm, zero = when + w.count * beat; let at = 0;
      const events = w.taps.flatMap((len) => { const s = at; at += Math.abs(len); return len < 0 ? [] : [[s, 'keydown'], [s + len * .85, 'keyup']] as [number, string][]; });
      const tick = () => { while (events.length && ctx.currentTime >= zero + events[0][0] * beat) dispatchEvent(new KeyboardEvent(events.shift()![1], { key: ' ' })); if (events.length) requestAnimationFrame(tick); };
      tick();
    }
    return start.call(this, when);
  };
}
