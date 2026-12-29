import { midiToHz } from './pitch';

export const VOWELS = ['Ah', 'Oo', 'Ee'];
const MOUTHS = [[760, 1250], [340, 780], [300, 2500]];
/** A held chord of voices. Any one of them can be made louder or softer, or change its vowel, while it sounds. */
export class Choir {
  private ctx?: AudioContext;
  private voices: { loud: GainNode; bands: BiquadFilterNode[] }[] = [];
  start(parts: { midi: number; vowel: number; db: number }[]) {
    this.stop();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); void ctx.resume();
    const out = ctx.createGain(); out.connect(ctx.destination); out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(.5, ctx.currentTime + .15);
    this.voices = parts.map(({ midi, vowel, db }, i) => {
      const o = ctx.createOscillator(), loud = ctx.createGain(), body = ctx.createBiquadFilter(), soft = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = midiToHz(midi); body.type = 'lowpass'; body.frequency.value = 400; soft.gain.value = .3; loud.gain.value = .3 * 10 ** (db / 20); loud.connect(out);
      const bands = MOUTHS[vowel].map((hz) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = 6; o.connect(b); b.connect(loud); return b; });
      // A little vibrato, different in each voice, so they sound like people.
      const v = ctx.createOscillator(), deep = ctx.createGain(); v.frequency.value = 4.8 + i * .35; deep.gain.value = 9; v.connect(deep); deep.connect(o.detune); v.start();
      o.connect(body); body.connect(soft); soft.connect(loud); o.start(); return { loud, bands };
    });
  }
  level(i: number, db: number) { if (this.ctx) this.voices[i]?.loud.gain.setTargetAtTime(.3 * 10 ** (db / 20), this.ctx.currentTime, .03); }
  vowel(i: number, vowel: number) { if (this.ctx) this.voices[i]?.bands.forEach((b, k) => b.frequency.setTargetAtTime(MOUTHS[vowel][k], this.ctx!.currentTime, .05)); }
  stop() { if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close(); this.ctx = undefined; this.voices = []; }
}

/** A steady Do, and a second note over it that can be bent while it sounds. */
export class Drone {
  private ctx?: AudioContext;
  private second?: OscillatorNode;
  start(home: number, over?: number) {
    this.stop();
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })); void ctx.resume();
    const out = ctx.createGain(); out.connect(ctx.destination); out.gain.setValueAtTime(0, ctx.currentTime); out.gain.linearRampToValueAtTime(1, ctx.currentTime + .15);
    // Bright enough for the upper parts of both notes to meet, which is where the wobble is heard.
    const voice = (midi: number) => { const o = ctx.createOscillator(), soft = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = midiToHz(midi); soft.type = 'lowpass'; soft.frequency.value = 1600; g.gain.value = .12; o.connect(soft); soft.connect(g); g.connect(out); o.start(); return o; };
    voice(home); this.second = over === undefined ? undefined : voice(over);
  }
  bend(over: number) { if (this.ctx) this.second?.frequency.setTargetAtTime(midiToHz(over), this.ctx.currentTime, .02); }
  stop() { if (this.ctx && this.ctx.state !== 'closed') void this.ctx.close(); this.ctx = this.second = undefined; }
}
