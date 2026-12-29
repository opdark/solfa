import { describe, expect, test } from 'vitest';
import { stretch } from '../src/audio/stretch';
import { assess } from '../src/audio/assess';
import { builtIn } from '../src/music/library';
import { sing } from './voice';

const song = builtIn('lib-twinkle', 'high')!, SPEEDS = [1.5, 2];
describe('a recording played faster', () => {
  test('is left alone at normal speed', () => { const a = new Float32Array([.1, .2]); expect(stretch(a, 44100, 1)).toBe(a); });
  test.each(SPEEDS.flatMap((s) => [[s, false], [s, true]] as const))('at %sx (low voice: %s) keeps every note, in tune and in time', (speed, low) => {
    const v = sing(song.notes.map((n) => [n.midi, n.start, n.len]), song.bpm, 44100, { low, sound: 'doo', jitter: 0, late: 0 }), out = stretch(v.pcm as Float32Array<ArrayBuffer>, v.rate, speed);
    expect(out.length / v.pcm.length).toBeCloseTo(1 / speed, 3);
    const r = assess({ ...song, bpm: song.bpm * speed }, out, v.rate, v.zero / speed)!;
    expect(r.notes.filter((n) => n.kind === 'wrong')).toEqual([]);
    for (const skill of ['reading', 'pitch', 'rhythm']) expect([skill, r.skills.find((s) => s.skill === skill)!.level]).toEqual([skill, 'secure']);
  }, 20000);
  test.each(SPEEDS)('at %sx keeps the voice as loud and as clean', (speed) => {
    const rate = 44100, tone = Float32Array.from({ length: rate * 2 }, (_, i) => .5 * Math.sin((2 * Math.PI * 147 * i) / rate)), out = stretch(tone, rate, speed).slice(4000, -4000);
    let all = 0; out.forEach((x) => { all += x * x; });
    let crossings = 0; for (let i = 1; i < out.length; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++;
    expect((crossings * rate) / out.length).toBeCloseTo(147, 0); expect(Math.sqrt((2 * all) / out.length)).toBeGreaterThan(.48); expect(Math.sqrt((2 * all) / out.length)).toBeLessThan(.52);
  });
  test('two minutes are ready quickly', () => { const long = Float32Array.from({ length: 44100 * 120 }, (_, i) => Math.sin(i / 30)); const t = performance.now(); stretch(long, 44100, 1.5); expect(performance.now() - t).toBeLessThan(3000); });
});
