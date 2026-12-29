import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Song } from '../music/types';
import { ORDER, PATTERNS, TEXTURES, bassPitch, bassSong, bassTrouble, planSong, singable } from '../music/arrange';
import { PARTS } from '../music/choir';
import { Mixer, levelled, type Track } from '../audio/mixer';
import { drum, findBeats } from '../audio/beats';
import { follow, type Round } from '../audio/rounds';
import { click, speakerDelay } from '../audio/sound';
import { assess } from '../audio/assess';
import { LEAKED, judgeBeats, judgePart, leaked, type Item } from '../lessons/judge';
import { settings } from '../settings';
import { Beats, NonStop, Scrub, usePlay } from './BarPlay';
import { Dock, NoteKeys, useDrill, useMic } from './lessonparts';
import type { Tone } from '../audio/drill';
import { SCALE } from '../lessons/content';
import { useSinging } from './useSinging';
import { Staff, type StaffHandle } from './Staff';
import { Slider } from './controls';
import { Choice, Icon, RoundButton } from './kit';

/** A bass written bar by bar. The line on the staff shows which bar is next. */
export function BassWriter({ chords, live, right }: { chords: string[]; /** Says at once what is wrong, and waits for a better note. */ live?: boolean; right: (bass: (string | null)[]) => ReactNode }) {
  const drill = useDrill(), [bass, setBass] = useState<(string | null)[]>(() => chords.map(() => null)), [word, setWord] = useState(''), song = bassSong(chords, bass);
  const { view, on, play, pause, at, jump } = usePlay(song, 'ink', true, false, 'both', { onNote: () => setWord('') }), bar = Math.floor(at / 4);
  const write = (i: number) => {
    const name = SCALE[i].name, next = bass.map((b, k) => (k === bar ? name : b)); setBass(next); pause(); drill.play(0, [{ midi: bassPitch(name), at: 0, len: .7 }]);
    const wrong = live ? bassTrouble(chords, next, bar) : null; setWord(wrong ?? (live ? 'Right' : '')); jumpTo(wrong ? bar : Math.min(chords.length - 1, bar + 1));
  };
  const jumpTo = (b: number) => jump(b * 4);
  return (
    <>
      <div className="stage">{view}</div>
      <Dock>
        <div className="reading"><strong role="status" className={`verdict ${word && word !== 'Right' ? 'off' : ''}`}>{word || `Bar ${bar + 1}: ${chords[bar] === 'La' ? 'La minor' : chords[bar]} chord`}</strong></div>
        <NoteKeys onPick={write} />
        <div className="transport"><span className="side"><NonStop playing={!!on} start={() => { drill.stop(); play(); }} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => { if (on) { pause(); return; } drill.stop(); if (bar === chords.length - 1) jump(0); play(); }} />{right(bass)}</div>
      </Dock>
    </>
  );
}

export const textureTones = ({ piece, is }: { piece: number; is: number }): Tone[] => { const s = planSong(piece, [is]), beat = .42; return [...s.notes.map((n) => ({ n, v: .9 })), ...s.others![0].notes.map((n) => ({ n, v: .4 }))].map(({ n, v }) => ({ midi: n.midi, at: n.start * beat, len: n.len * beat - .04, vol: [v, v] as [number, number] })); };
/** Three sections, each with a texture, played as one. Tap a number to start from there. */
export function Planner({ piece, plan, onPlan, say, right }: { piece: number; plan: number[]; onPlan: (p: number[]) => void; say?: ReactNode; right: ReactNode }) {
  const song = planSong(piece, plan), { on, beat, play, pause, at, jump } = usePlay(song, 'ink', true), now = Math.floor(at / 16);
  const change = (i: number, t: number) => { const next = plan.map((x, k) => (k === i ? t : x)); pause(); jump(i * 16); onPlan(next); };
  return (
    <>
      <div className="stage"><div className="sections">{plan.map((t, i) => <div key={i}><button type="button" className="from" aria-label={`Start from section ${i + 1}`} aria-current={now === i ? 'true' : undefined} onClick={() => jump(i * 16)}>{i + 1}</button><Choice label={`Section ${i + 1}`} value={String(t)} onChange={(v) => change(i, Number(v))} options={TEXTURES.map((x, k) => [String(k), x])} /></div>)}</div></div>
      <Dock><div className="reading">{say}<Beats at={beat} /></div><div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{right}</div></Dock>
    </>
  );
}

export const DRUMS = ['B', 'Ts', 'K'] as const, DRUM_NAMES = ['Kick', 'Hat', 'Snare'];
const TEMPO = 100, HALF = 30 / TEMPO;
/** One bar of a pattern: a row for each sound, a column for each half beat. */
export function Grid({ pattern, now, onPick }: { pattern: number; now: number; onPick?: (i: number) => void }) {
  return (
    <div className="beats" role="group" aria-label={`Pattern: ${PATTERNS[pattern].map((x) => x || 'rest').join(' ')}`}>
      {DRUMS.map((d) => [<strong key={d}>{d}</strong>, ...PATTERNS[pattern].map((x, i) => <button key={d + i} type="button" tabIndex={d === 'B' && onPick ? 0 : -1} aria-label={`${i % 2 ? `${(i + 1) / 2} and` : i / 2 + 1}`} className={`${x === d ? 'hit' : ''} ${i === now ? 'now-on' : ''}`} onClick={() => onPick?.(i)} />)])}
      <span />{PATTERNS[pattern].map((_, i) => <span key={i} aria-hidden="true">{i % 2 ? '' : i / 2 + 1}</span>)}
    </div>
  );
}
/** Plays a pattern for four bars, from any column, or non-stop. */
export function usePattern(pattern: number) {
  const ctx = useRef<AudioContext>(undefined), halt = useRef<() => void>(undefined), place = useRef(0), [on, setOn] = useState(false), [now, setNow] = useState(0);
  const pause = () => { halt.current?.(); halt.current = undefined; if (ctx.current && ctx.current.state !== 'closed') void ctx.current.close(); ctx.current = undefined; setOn(false); };
  useEffect(() => () => pause(), []);
  const play = () => {
    pause(); const c = (ctx.current = new AudioContext({ latencyHint: 'interactive' })); void c.resume(); setOn(true);
    const round = (begin: number, from: number): Round => { const out = c.createGain(); out.gain.value = .8; out.connect(c.destination); for (let i = from; i < 32; i++) { const d = PATTERNS[pattern][i % 8]; if (d) drum(c, out, d, begin + (i - from) * HALF); } return { begin, end: begin + (32 - from) * HALF, out, onTime: (t) => { const i = (from + Math.max(0, Math.floor(t / HALF))) % 8; place.current = i; setNow(i); } }; };
    halt.current = follow(c, round(c.currentTime + .12, place.current), { wanted: () => settings().repeat, again: (at) => round(at, 0), onEnd: () => { pause(); place.current = 0; setNow(0); } });
  };
  const jump = (i: number) => { place.current = i; setNow(i); if (on) play(); };
  return { on, now, play, pause, jump };
}
/** Counts in, then listens to a pattern being kept. */
export function useBeatTake(pattern: number, bars: number, onItems: (items: Item[]) => void) {
  const { open, close, error } = useMic(), raf = useRef(0), asked = useRef(0), [at, setAt] = useState<number | null>(null);
  const stop = () => { asked.current++; cancelAnimationFrame(raf.current); close(); setAt(null); };
  useEffect(() => () => { asked.current = -1; cancelAnimationFrame(raf.current); }, []);
  const start = async () => {
    const mine = ++asked.current; setAt(-9); const m = await open(); if (asked.current !== mine) return; if (!m) { setAt(null); return; }
    const c = m.ctx, zero = c.currentTime + .3 + 8 * HALF; for (let i = 0; i < 4; i++) click(c, zero - (8 - i * 2) * HALF, i === 0);
    const tick = () => {
      const t = (c.currentTime - speakerDelay(c) - zero) / HALF; setAt(Math.max(-9, Math.floor(t)));
      if (t < bars * 8 + 1) { raf.current = requestAnimationFrame(tick); return; }
      const from = zero - .6, pcm = m.cut(from, c.currentTime); setAt(null); close(); onItems(judgeBeats(PATTERNS[pattern], findBeats(pcm, c.sampleRate), TEMPO, .6, bars));
    };
    raf.current = requestAnimationFrame(tick);
  };
  return { at, start, stop, error, /** The count, then the bar. */ say: at === null ? null : at < -8 ? '\u00a0' : at < 0 ? String(5 + Math.floor(at / 2)) : `Bar ${Math.min(bars, Math.floor(at / 8) + 1)} of ${bars}` };
}

/** Sliders over parts that sound together, with the tune's staff to choose where to play from. */
export function MixDesk({ song, tracks, levels, onLevels, say, right }: { song: Song; tracks: Track[]; levels: number[]; onLevels: (l: number[]) => void; say?: ReactNode; right: ReactNode }) {
  const mixer = useRef<Mixer>(undefined); mixer.current ??= new Mixer();
  const staff = useRef<StaffHandle>(null), place = useRef(0), [at, setAt] = useState(0), [on, setOn] = useState(false), beat = 60 / song.bpm, total = 16;
  useEffect(() => { staff.current?.setBeat(0); const m = mixer.current!; return () => m.stop(); }, []);
  const move = (b: number) => { place.current = b; setAt(Math.floor(b * 2) / 2); staff.current?.setBeat(b); }, pause = () => { mixer.current!.stop(); setOn(false); };
  const play = () => { setOn(true); mixer.current!.play(tracks, levels, place.current * beat, total * beat, { wanted: () => settings().repeat, onTime: (t) => move(Math.min(total - .01, t / beat)), onEnd: () => { setOn(false); move(0); } }); };
  const jump = (b: number) => { const was = on; pause(); move(Math.max(0, Math.min(total - .5, b))); if (was) play(); };
  return (
    <>
      <div className="stage"><Scrub {...{ song, staff, place, at, total, jump }} look="ink" plain grab={(b) => { pause(); move(b); }} />
        <div className="mix">{PARTS.map((p, i) => <Slider key={p} label={p} value={levels[i]} min={0} max={10} step={1} onChange={(v) => { mixer.current!.level(i, v); onLevels(levels.map((x, k) => (k === i ? v : x))); }} />)}</div></div>
      <Dock><div className="reading">{say}</div><div className="transport"><span className="side"><NonStop playing={on} start={play} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{right}</div></Dock>
    </>
  );
}

export interface Take { track: Track; item: Item }
export type Takes = (Take | undefined)[];
/** Parts sung one after another, each over those already recorded. Any of them can be sung again. */
export function Layers({ piece, parts, takes, onTakes, right }: { piece: number; parts: number[]; takes: Takes; onTakes: (t: Takes) => void; right: ReactNode }) {
  const order = ORDER.filter((p) => parts.includes(p)), [at, setAt] = useState(() => order.find((p) => !takes[p]) ?? order[order.length - 1]), [word, setWord] = useState(''), song = singable(piece, at), staff = useRef<StaffHandle>(null), done = order.filter((p) => p !== at && takes[p]);
  const { phase, setPhase, error, start, lead, pulse, tooQuiet, counting, gone } = useSinging(song, { backing: () => done.map((p) => takes[p]!.track), onLive: (b) => staff.current?.follow(b), onTake: (take) => {
    // What sounded along was this singer's own voice, singing the other parts.
    const along: Song = { ...song, others: done.map((p) => ({ notes: singable(piece, p).notes })) };
    if (done.length && leaked(along, take.pcm, take.rate, take.zero)) { setWord(LEAKED); setPhase('ready'); return; }
    const item = judgePart(PARTS[at], assess(song, take.pcm, take.rate, take.zero)); if (gone.current) return;
    setPhase('ready'); if (item.detail === 'Not heard') { setWord(item.detail); return; }
    const next = takes.slice(); next[at] = { track: levelled(take), item }; onTakes(next);
    // A good take leads straight on to the next part.
    const open = order.find((p) => !next[p]); if (item.ok && open !== undefined) { setAt(open); setWord(''); } else setWord(item.ok ? 'Recorded' : item.detail);
  } });
  const busy = phase === 'starting' || phase === 'singing' || phase === 'marking', bad = !!word && word !== 'Recorded';
  return (
    <>
      <div className="stage">{phase === 'failed' ? <p className="empty" role="alert">{error}</p> : <Staff ref={staff} song={song} look="ink" plain fill />}
        {done.length > 0 && <p className="muted center">Use headphones</p>}
        {order.length > 1 && <div className="takes" role="group" aria-label="Parts" style={{ gridTemplateColumns: `repeat(${order.length}, minmax(0, 1fr))` }}>{order.map((p) => <button key={p} type="button" className={takes[p] ? 'done' : ''} aria-pressed={p === at} disabled={busy} onClick={() => { setAt(p); setWord(''); }}>{takes[p] && <Icon name="check" size={15} />}{PARTS[p]}</button>)}</div>}</div>
      <Dock>
        <div className="reading"><span className={`big ${busy || !word ? '' : bad ? 'fix' : 'good'} ${word === LEAKED ? 'long' : ''}`} role="status">{busy ? (phase === 'marking' ? '\u00a0' : lead ?? 'Sing') : word || PARTS[at]}</span><Beats at={phase === 'singing' ? pulse : null} /><span className="muted hint">{phase === 'singing' && !counting && tooQuiet ? 'Too quiet. Move closer.' : ''}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon="mic" label={takes[at] ? 'Sing it again' : 'Sing'} disabled={busy} onClick={() => { setWord(''); void start(); }} />{busy ? <span className="side" /> : right}</div>
      </Dock>
    </>
  );
}
