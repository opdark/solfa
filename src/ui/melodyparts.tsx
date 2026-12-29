import { useEffect, useRef, useState } from 'react';
import type { Tone } from '../audio/drill';
import type { Song } from '../music/types';
import { SIGNS, SING_KEY, noteUp, singDo, type Leap } from '../lessons/content';
import { judgeLeap, judgeSwell, type Swell } from '../lessons/judge';
import { pitchOf } from '../music/theory';
import { settings, useSettings } from '../settings';
import { TAP_BEAT, useDrill, useMic } from './lessonparts';
import { Staff } from './Staff';
import { Button } from './kit';

/** The two notes of a leap, as a singer of this voice reads them. Described by letter, so the names stay a question. */
export function LeapStaff({ leap }: { leap: Leap }) {
  const { voice } = useSettings(), at = (i: number) => singDo(voice) + noteUp(i), letter = (i: number) => pitchOf(at(i), SING_KEY).letterName;
  const song: Song = { id: 'leap', name: '', createdAt: 0, bpm: 72, beats: 4, key: SING_KEY, tuning: 0, notes: [leap.from, leap.to].map((s, i) => ({ id: String(i), midi: at(s), start: i * 2, len: 2 })) };
  return <div role="img" aria-label={`From ${letter(leap.from)} ${leap.to > leap.from ? 'up' : 'down'} to ${letter(leap.to)}`}><Staff song={song} look="ink" plain fill /></div>;
}
/** Gives the first note, then listens for both. */
export function useLeap() {
  const { mic, open, error } = useMic(), drill = useDrill(), timer = useRef(0), [turn, setTurn] = useState<'listen' | 'sing' | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const stop = () => { clearTimeout(timer.current); drill.stop(); setTurn(null); };
  const ask = async (leap: Leap, then: (wrong: string | null) => void) => {
    const m = await open(); if (!m) { setTurn(null); return; }
    const from = singDo(settings().voice) + noteUp(leap.from), to = singDo(settings().voice) + noteUp(leap.to); setTurn('listen');
    drill.play(SING_KEY, [{ midi: from, at: 0, len: 1.1 }], { end: 1.35, onEnd: () => {
      setTurn('sing'); const began = m.ctx.currentTime;
      timer.current = window.setTimeout(() => { const wrong = judgeLeap(m.cut(began, m.ctx.currentTime), m.ctx.sampleRate, from, to); setTurn(null); then(wrong); }, 4000);
    } });
  };
  return { mic, drill, turn, ask, stop, error };
}

/** Three bars of each time, told apart by where the low note falls. */
export function timeTones(kind: number): Tone[] {
  const bar = [[0, 4, 4], [0, 4, 7, 4], [0, 4, 4, 7, 4, 4]][kind], pace = kind === 2 ? .27 : .56;
  return Array.from({ length: kind === 2 ? 3 : 4 }).flatMap((_, b) => bar.map((up, i) => ({ midi: 60 + up, at: (b * bar.length + i) * pace, len: pace * .85, vol: (i === 0 ? [1.2, 1.2] : up === 7 ? [.8, .8] : [.4, .4]) as [number, number] })));
}
/** A short tune, then the same tune changed. */
export function signTones(is: number): Tone[] {
  const [a, b] = [[.16, .16], [1.2, 1.2], [.1, 1.2], [1.2, .1]][is], at = (x: number) => a + (b - a) * x;
  const once = (from: number, vol: (x: number) => number): Tone[] => [0, 4, 7, 4, 0].map((up, i) => ({ midi: 60 + up, at: from + i * .5, len: .46, vol: [vol(i / 5), vol((i + 1) / 5)] }));
  return [...once(0, () => .5), ...once(3.1, at)];
}
export const SignKeys = ({ onPick, disabled }: { onPick: (i: number) => void; disabled?: boolean }) => <div className="sign-keys" role="group" aria-label="Signs">{SIGNS.map((s, i) => <Button key={s.sign} aria-label={s.name} disabled={disabled} onClick={() => onPick(i)}>{s.sign === 'p' || s.sign === 'f' ? s.sign : <svg width={34} height={20} viewBox="0 0 34 20" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.sign === '<' ? 'M32 2L2 10l30 8' : 'M2 2l30 8L2 18'} /></svg>}</Button>)}</div>;

const BEATS = 8;
export const SWELLS: Record<Swell, { name: string; say: (beat: number) => string; label: string }> = {
  step: { name: 'Soft, then loud', say: (b) => (b < 4 ? 'Soft' : 'Loud'), label: 'Soft for four beats, then loud for four' }, grow: { name: 'Grow', say: () => 'Grow', label: 'Growing for eight beats' }, fade: { name: 'Fade', say: () => 'Fade', label: 'Fading for eight beats' },
};
/** Do, four clicks, then one note held for eight beats while its loudness is drawn. */
export function useSwell() {
  const { mic, open, frame, error } = useMic(), drill = useDrill(), points = useRef<{ x: number; db: number }[]>([]), began = useRef<number | null>(null), [beat, setBeat] = useState<number | null>(null), [busy, setBusy] = useState(false);
  frame.current = (f) => { if (began.current === null) return; points.current.push({ x: (mic.current!.ctx.currentTime - began.current) / (BEATS * TAP_BEAT), db: f.midi !== null && f.rms > .0015 ? 20 * Math.log10(f.rms) : NaN }); };
  const stop = () => { drill.stop(); began.current = null; setBusy(false); setBeat(null); };
  const run = async (shape: Swell, then: (wrong: string | null) => void) => {
    points.current = []; began.current = null; setBeat(null); setBusy(true); const m = await open(); if (!m) { setBusy(false); return; }
    const lead = 1.6;
    drill.play(SING_KEY, [{ midi: singDo(settings().voice), at: 0, len: 1.2 }], {
      clicks: [0, 1, 2, 3].map((i) => lead + i * TAP_BEAT), end: lead + (4 + BEATS) * TAP_BEAT + .25,
      onTime: (t) => { const b = Math.floor((t - lead) / TAP_BEAT) - 4; if (b >= 0 && began.current === null) began.current = m.ctx.currentTime; setBeat(t < lead ? null : Math.min(BEATS - 1, b)); },
      onEnd: () => { const from = began.current ?? 0; stop(); then(judgeSwell(m.cut(from, m.ctx.currentTime), m.ctx.sampleRate, shape, BEATS * TAP_BEAT)); },
    });
  };
  return { run, stop, busy, beat, points, error, /** What to show in large type while it runs. */ word: (shape: Swell) => (beat === null ? 'Listen' : beat < 0 ? String(beat + 5) : SWELLS[shape].say(beat)) };
}
/** The shape to sing, with the voice drawn over it. */
export function SwellShape({ shape, points }: { shape: Swell; points: React.RefObject<{ x: number; db: number }[]> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvas.current; if (!c) return;
      const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const low = .22, high = .92, tall = (x: number) => (shape === 'step' ? (x < .5 ? low : high) : shape === 'grow' ? low + (high - low) * x : high - (high - low) * x);
      g.fillStyle = '#E4F0EF'; g.beginPath(); g.moveTo(0, h);
      for (const x of [0, .4999, .5, 1]) g.lineTo(x * w, h - tall(x) * h); g.lineTo(w, h); g.fill();
      const list = points.current, top = Math.max(-34, ...list.filter((p) => !Number.isNaN(p.db)).map((p) => p.db));
      g.strokeStyle = '#152033'; g.lineWidth = 4; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); let on = false;
      // The loudest moment so far sits near the top, since every microphone differs.
      list.forEach((p, i) => { if (Number.isNaN(p.db)) { on = false; return; } const near = list.slice(Math.max(0, i - 3), i + 1).filter((q) => !Number.isNaN(q.db)), db = near.reduce((a, q) => a + q.db, 0) / near.length, y = h - Math.max(.03, high + (db - top) / 26) * h; if (on) g.lineTo(p.x * w, y); else g.moveTo(p.x * w, y); on = true; });
      g.stroke();
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [shape]);
  return <canvas ref={canvas} className="swell" role="img" aria-label={SWELLS[shape].label} />;
}
