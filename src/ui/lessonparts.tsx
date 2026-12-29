import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Song } from '../music/types';
import { countsOf } from '../music/theory';
import { DO_PLACE, MIDDLE_C, READ_DO, READ_KEY, SCALE, bassLetter, placeName, timed, type Move, type Signature } from '../lessons/content';
import { remember, useSettings } from '../settings';
import { Choice, RoundButton } from './kit';
import { Drill } from '../audio/drill';
import { Mic } from '../audio/mic';
import { micProblem } from '../audio/recorder';
import type { Frame } from '../audio/pitch';
import type { Item, Press } from '../lessons/judge';
import { COLOR, Shape, Staff, type StaffHandle } from './Staff';

const INK = '#152033';

export function useWidth() {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => { const el = box.current!; setW(el.clientWidth); const o = new ResizeObserver(() => setW(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, []);
  return [box, w] as const;
}

export function useDrill() {
  const drill = useRef<Drill>(undefined); drill.current ??= new Drill();
  useEffect(() => { const d = drill.current!; return () => d.stop(); }, []);
  return drill.current;
}

/** Opens the microphone on request and always closes it when the screen goes. */
export function useMic() {
  const mic = useRef<Mic>(undefined), gone = useRef(false), frame = useRef<(f: Frame) => void>(() => {}), [error, setError] = useState('');
  useEffect(() => { gone.current = false; return () => { gone.current = true; mic.current?.close(); mic.current = undefined; }; }, []);
  const open = async (): Promise<Mic | undefined> => {
    if (mic.current) return mic.current;
    setError('');
    try {
      const m = await Mic.open((f) => frame.current(f));
      if (gone.current) { m.close(); return; }
      return (mic.current = m);
    } catch (e) { if (!gone.current) setError(micProblem(e)); }
  };
  const close = () => { mic.current?.close(); mic.current = undefined; };
  return { mic, open, close, frame, error };
}

/** Said wherever the app sings while listening. */
export const Dark = ({ many }: { many?: boolean }) => <p className="muted center">Use headphones{many ? '' : '. Yours is the dark line.'}</p>;

function Lines({ w, g, top, sig = 1, bass }: { w: number; g: number; top: number; sig?: Signature; bass?: boolean }) {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={0} x2={w} y1={top + i * g} y2={top + i * g} stroke={INK} strokeOpacity={.55} strokeWidth={1.4} />)}
      <text x={g * .25} y={top + 4 * g} fontFamily="Noto Music" fontSize={g * 4} fill={INK}>{bass ? '\u{1D122}' : '\u{1D11E}'}</text>
      {sig !== 0 && <text x={g * 3.1} y={top + g * (sig > 0 ? .7 : 2.7)} fontFamily="Noto Music, 'Segoe UI Symbol', sans-serif" fontSize={g * 2.5} fill={INK}>{sig > 0 ? '♯' : '♭'}</text>}
    </>
  );
}

/** A big staff for one note. With `onPlace` the note can be tapped or dragged into position. */
export function OneNote({ step, onPlace, mark, sig = 1, home = DO_PLACE, color, bass, label }: { bass?: boolean; step: number | null; onPlace?: (step: number) => void; /** A place to count from. */ mark?: { step: number; text: string }; sig?: Signature; /** Where Do is, for the note's shape. */ home?: number; color?: boolean; label: string }) {
  const [box, w] = useWidth(), g = Math.min(34, w / 12), top = g * 1.6, h = g * 7.4, y = (s: number) => top + 4 * g - (s * g) / 2, x = w * .66;
  const place = (e: PointerEvent) => { const b = box.current!.getBoundingClientRect(); onPlace!(Math.max(0, Math.min(8, Math.round(((top + 4 * g - (e.clientY - b.top)) / g) * 2)))); };
  const key = (e: KeyboardEvent) => { const to = { ArrowUp: (step ?? -1) + 1, ArrowDown: (step ?? 9) - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); onPlace!(Math.max(0, Math.min(8, to))); } };
  const s = step === null ? null : SCALE[(((step - home) % 7) + 7) % 7].s;
  const control = onPlace ? {
    role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 8, 'aria-valuenow': step ?? undefined, 'aria-valuetext': step === null ? 'Empty' : placeName(step), onKeyDown: key,
    onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); place(e); }, onPointerMove: (e: PointerEvent) => { if (e.buttons) place(e); },
  } : { role: 'img', 'aria-label': label };
  return (
    <div ref={box} className={`one-note ${onPlace ? 'placing' : ''}`} {...control}>
      {w > 0 && (
        <svg width={w} height={h} style={{ display: 'block' }} aria-hidden="true">
          <Lines w={w} g={g} top={top} sig={sig} bass={bass} />
          {mark && <g><line x1={g * 4.6} x2={g * 5.8} y1={y(mark.step)} y2={y(mark.step)} stroke="#0B6E69" strokeWidth={5} strokeLinecap="round" /><text x={g * 5.2} y={y(mark.step) - g * .35} textAnchor="middle" fontSize={15} fontWeight={650} fill="#0B6E69">{mark.text}</text></g>}
          {step !== null && s && (
            <g>
              <line x1={x + (step < 4 ? g * .58 : -g * .58)} x2={x + (step < 4 ? g * .58 : -g * .58)} y1={y(step)} y2={y(step) + (step < 4 ? -g * 3.1 : g * 3.1)} stroke={INK} strokeWidth={2} />
              {color ? <Shape s={s} x={x} y={y(step)} r={g * .56} fill={COLOR[s]} /> : <ellipse cx={x} cy={y(step)} rx={g * .66} ry={g * .47} transform={`rotate(-20 ${x} ${y(step)})`} fill={INK} />}
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

/** Both staves, joined by middle C. The note can be tapped or dragged anywhere from the lowest line to the highest. */
export function GrandStaff({ step, onPlace }: { step: number; onPlace: (step: number) => void }) {
  const [box, w] = useWidth(), g = Math.min(24, w / 16), foot = g * 12, y = (s: number) => foot - (s * g) / 2, x = w * .62, put = (s: number) => onPlace(Math.max(0, Math.min(20, s)));
  const place = (e: PointerEvent) => put(Math.round(((foot - (e.clientY - box.current!.getBoundingClientRect().top)) / g) * 2));
  const up = step > 10 ? step < 16 : step < 4;
  return (
    <div ref={box} className="one-note placing" role="slider" tabIndex={0} aria-label="Place on both staves" aria-valuemin={0} aria-valuemax={20} aria-valuenow={step} aria-valuetext={step === MIDDLE_C ? 'Middle C' : bassLetter(step)}
      onKeyDown={(e) => { const to = { ArrowUp: step + 1, ArrowDown: step - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); put(to); } }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); place(e); }} onPointerMove={(e) => { if (e.buttons) place(e); }}>
      {w > 0 && (
        <svg width={w} height={g * 13.6} style={{ display: 'block' }} aria-hidden="true">
          <Lines w={w} g={g} top={y(20)} sig={0} /><Lines w={w} g={g} top={y(8)} sig={0} bass />
          <line x1={1} x2={1} y1={y(20)} y2={y(0)} stroke={INK} strokeWidth={2.5} />
          {step !== MIDDLE_C && <line x1={x - g * 1.2} x2={x + g * 1.2} y1={y(MIDDLE_C)} y2={y(MIDDLE_C)} stroke="#0B6E69" strokeWidth={2} strokeDasharray="4 4" />}
          <text x={x + g * 1.8} y={y(MIDDLE_C) + 5} fontSize={15} fontWeight={650} fill="#0B6E69">Middle C</text>
          {step === MIDDLE_C && <line x1={x - g * 1.2} x2={x + g * 1.2} y1={y(step)} y2={y(step)} stroke={INK} strokeWidth={2} />}
          <line x1={x + (up ? g * .58 : -g * .58)} x2={x + (up ? g * .58 : -g * .58)} y1={y(step)} y2={y(step) + (up ? -g * 3 : g * 3)} stroke={INK} strokeWidth={2} />
          <ellipse cx={x} cy={y(step)} rx={g * .66} ry={g * .47} transform={`rotate(-20 ${x} ${y(step)})`} fill={INK} />
        </svg>
      )}
    </div>
  );
}

/** The scale on one staff, the chosen note picked out. */
export function ScaleStaff({ chosen, onPick, ink, high }: { chosen: number; onPick: (i: number) => void; ink?: boolean; /** Add the next Do, and join the notes that are a half step apart. */ high?: boolean }) {
  const notes = high ? [...SCALE, SCALE[0]] : SCALE;
  const [box, w] = useWidth(), g = Math.min(26, w / 23), top = g * 1.6, h = g * 7, x0 = g * 4.6, step = (w - x0) / notes.length;
  return (
    <div ref={box} role="img" aria-label={high ? 'The scale, from Do on line 2 to high Do above line 5' : 'The seven notes, from Do on line 2 up to Ti on line 5'}>
      {w > 0 && (
        <svg width={w} height={h} style={{ display: 'block' }}>
          <rect x={x0 + chosen * step} y={0} width={step} height={h} rx={8} fill="#E4F0EF" />
          <Lines w={w} g={g} top={top} />
          {high && [2, 6].map((i) => { const x = x0 + step * (i + .5), y = top + 4 * g - ((DO_PLACE + i) * g) / 2 + g * 1.15; return <path key={i} d={`M${x} ${y}q${step * .6} ${g * .9} ${step} ${-g * .5}`} fill="none" stroke="#0B6E69" strokeWidth={2.5} strokeLinecap="round" />; })}
          {notes.map((n, i) => {
            const x = x0 + step * (i + .5), y = top + 4 * g - ((DO_PLACE + i) * g) / 2;
            return <g key={i} onClick={() => onPick(i)} style={{ cursor: 'pointer' }}>{ink ? <ellipse cx={x} cy={y} rx={g * .66} ry={g * .47} transform={`rotate(-20 ${x} ${y})`} fill={INK} /> : <Shape s={n.s} x={x} y={y} r={g * .56} fill={COLOR[n.s]} />}<rect x={x - step / 2} y={0} width={step} height={h} fill="transparent" /></g>;
          })}
        </svg>
      )}
    </div>
  );
}

/** A row of answers. */
export const Keys = ({ names, label, onPick, disabled, chosen, className = '' }: { names: string[]; label: string; onPick: (i: number) => void; disabled?: boolean; chosen?: number; className?: string }) => <div className={`keys ${className}`} role="group" aria-label={label}>{names.map((n, i) => <button key={n} type="button" aria-pressed={chosen === undefined ? undefined : chosen === i} disabled={disabled} onClick={() => onPick(i)}>{n}</button>)}</div>;
export const VoiceChoice = ({ disabled }: { disabled?: boolean }) => { const { voice } = useSettings(); return <Choice label="Voice" value={voice} onChange={(v) => { if (!disabled) remember('voice', v); }} options={[['low', 'Low voice'], ['high', 'High voice']]} />; };
/** Two notes in standard writing, a step or a skip apart. */
export const TwoNotes = ({ move }: { move: Move }) => { const at = (i: number) => placeName(DO_PLACE + i).toLowerCase(); return <div role="img" aria-label={`From ${at(move.from)} to ${at(move.to)}`}><Staff song={{ ...rhythmSong([2, 2]), notes: [move.from, move.to].map((s, i) => ({ id: String(i), midi: READ_DO + SCALE[s].up, start: i * 2, len: 2 })) }} look="ink" plain fill /></div>; };

export function NoteKeys({ onPick, chosen, color, disabled, high }: { onPick: (i: number) => void; chosen?: number; color?: boolean; disabled?: boolean; high?: boolean }) {
  return (
    <div className={`keys ${high ? 'eight' : ''}`} role="group" aria-label="Notes">
      {(high ? [...SCALE, SCALE[0]] : SCALE).map((n, i) => <button key={i} aria-label={i === 7 ? 'High Do' : undefined} type="button" disabled={disabled} aria-pressed={chosen === undefined ? undefined : chosen === i} onClick={() => onPick(i)}>{color && <svg width={18} height={18} aria-hidden="true"><Shape s={n.s} x={9} y={9} r={7} fill={COLOR[n.s]} /></svg>}{n.name}</button>)}
    </div>
  );
}

export const rhythmSong = (lengths: number[], time: Pick<Song, 'beats' | 'six'> = { beats: 4 }): Song => ({ id: 'rhythm', name: '', createdAt: 0, bpm: 72, ...time, key: READ_KEY, tuning: 0, notes: timed(lengths).map((n, i) => ({ id: String(i), midi: READ_DO, ...n })) });

export const TAP_BEAT = 60 / 72;
/** Shows a rhythm, counts in, and collects presses on the pad (or the space bar). */
export function TapPad({ song, echo, line, onDone, onBeat, onStart, startLabel = 'Start' }: { song?: Song; /** Play the rhythm first, unseen, then collect the presses. */ echo?: boolean; line?: boolean; startLabel?: string; onStart?: () => void; onBeat?: (offBeats: number) => void; onDone?: (presses: Press[]) => void }) {
  const drill = useDrill(), staff = useRef<StaffHandle>(null), presses = useRef<Press[]>([]), held = useRef<number | null>(null);
  const [beat, setBeat] = useState<number | null>(null), [down, setDown] = useState(false);
  const n = song?.beats ?? 4, pace = 60 / (song?.bpm ?? 72), total = song ? Math.ceil(Math.max(...song.notes.map((x) => x.start + x.len)) / n) * n : 8;
  const lead = echo ? n + total : n;
  const { step, per, strong } = song ? countsOf(song) : { step: 1, per: 4, strong: 4 };
  const now = () => drill.now() / pace - lead;
  const start = () => {
    presses.current = []; held.current = null; onStart?.();
    drill.play(READ_KEY, echo ? song!.notes.map((x) => ({ midi: x.midi, at: (n + x.start) * pace, len: x.len * pace - .05 })) : [], {
      clicks: Array.from({ length: (lead + total) / step }, (_, i) => i * step * pace), strong, end: (lead + total + .6) * pace,
      onTime: () => { const b = now(); setBeat(Math.floor(b / step)); if (line) staff.current?.setBeat(b < 0 ? null : Math.min(total - .01, b)); },
      onEnd: () => { if (held.current !== null) presses.current.push({ down: held.current, up: total }); held.current = null; setDown(false); setBeat(null); staff.current?.setBeat(null); onDone?.(presses.current); },
    });
    setBeat(-lead / step);
  };
  const press = () => { if (beat === null || held.current !== null) return; const b = now(); if (b < -.6) return; held.current = b; setDown(true); onBeat?.(b - Math.round(b)); };
  const release = () => { if (held.current === null) return; presses.current.push({ down: held.current, up: now() }); held.current = null; setDown(false); };
  useEffect(() => {
    const d = (e: globalThis.KeyboardEvent) => { if (e.key !== ' ' || beat === null) return; e.preventDefault(); if (!e.repeat) press(); }, u = (e: globalThis.KeyboardEvent) => { if (e.key === ' ' && beat !== null) { e.preventDefault(); release(); } };
    addEventListener('keydown', d); addEventListener('keyup', u); return () => { removeEventListener('keydown', d); removeEventListener('keyup', u); };
  });
  const pulse = beat === null ? -1 : ((beat % per) + per) % per;
  return (
    <>
      {song && !echo && <div role="img" aria-label={`Rhythm in beats: ${song.notes.flatMap((x, i) => { const gap = x.start - (i ? song.notes[i - 1].start + song.notes[i - 1].len : 0); return [...(gap > 0 ? [`rest ${gap}`] : []), x.len]; }).join(', ')}`}><Staff ref={staff} song={song} look="ink" plain fill /></div>}
      <div className="reading"><span className="dots" aria-hidden="true">{Array.from({ length: per }, (_, i) => <i key={i} className={i === pulse ? 'on' : ''} />)}</span></div>
      {beat === null
        ? <button type="button" className="pad ready" onClick={start}>{startLabel}</button>
        : <button type="button" className={`pad ${down ? 'down' : ''}`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(); }} onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}>{beat < 0 ? (echo && beat >= -total / step ? 'Listen' : beat + lead / step + 1) : song ? 'Press and hold' : 'Tap'}</button>}
    </>
  );
}

/** The voice as a moving line, against a band for the note to match. Without a target, it follows wherever the voice goes. */
export function Ladder({ points, target, fine }: { /** Show only what lies close by. */ fine?: boolean; points: React.RefObject<{ t: number; m: number | null }[]>; target?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvas.current; if (!c) return;
      const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const list = points.current, heard = list.filter((p) => p.m !== null).map((p) => p.m!).sort((a, b) => a - b);
      const centre = target ?? (heard.length ? (heard[0] + heard[heard.length - 1]) / 2 : 60), span = target === undefined ? 26 : fine ? 3 : 12, near = fine ? .25 : .5, end = list[list.length - 1]?.t ?? 0;
      const y = (m: number) => Math.max(5, Math.min(h - 5, h / 2 - ((m - centre) / span) * h));
      if (target !== undefined) { g.fillStyle = '#E4F0EF'; g.fillRect(0, y(centre + near), w, y(centre - near) - y(centre + near)); g.fillStyle = '#0B6E69'; g.fillRect(0, h / 2 - 1, w, 2); }
      g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      let on = false, last: [number, number] | null = null;
      for (const p of list) {
        if (p.m === null) { on = false; continue; }
        // Any octave counts, so show the voice in the octave of the note.
        const m = target === undefined ? p.m : p.m - 12 * Math.round((p.m - target) / 12), at: [number, number] = [w * .88 - ((end - p.t) / 5) * w, y(m)];
        if (on) g.lineTo(...at); else g.moveTo(...at); on = true; last = at;
      }
      g.stroke();
      if (last && on) { g.fillStyle = INK; g.beginPath(); g.arc(last[0], last[1], 8, 0, 7); g.fill(); }
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [target, fine]);
  return <canvas ref={canvas} className="ladder" role="img" aria-label="Your pitch" />;
}

export const Steps = ({ of, at }: { of: number; at: number }) => <div className="steps" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < at ? 'done' : i === at ? 'on' : ''} />)}</div>;
export const Dock = ({ children }: { children: ReactNode }) => <div className="dock panel">{children}</div>;

/** What every challenge does when its last question is answered. */
export type Run = { onDone: (items: Item[], /** One line to add to the result. */ note?: string) => void };
export function Problem({ text, again }: { text: string; again: () => void }) {
  return <><p className="empty" role="alert">{text}</p><Dock><div className="transport"><span className="side" /><RoundButton icon="redo" label="Try again" onClick={again} /><span className="side" /></div></Dock></>;
}
