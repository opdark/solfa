import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { remember, settings, useSettings } from '../settings';
import type { Recording, Song } from '../music/types';
import { pitchOf } from '../music/theory';
import { Player, songLength, type Hear } from '../audio/player';
import { COLOR, Staff, type Look, type StaffHandle } from './Staff';
import { lengthName } from './Check';
import { homeName, homePath } from './places';
import { NonStop } from './BarPlay';
import { Choice, Icon, IconButton, RoundButton, go, swap } from './kit';

const SPEEDS = [1, 1.5, 2] as const;
/** Where each song was left, until the app is closed. */
const places = new Map<string, number>();

export function Play({ song, recording, ready }: { song: Song; recording?: Recording; /** Came with the app, so there is nothing to fix. */ ready?: boolean }) {
  const { look, sync, voice, speed, ...saved } = useSettings();
  // A song without a recording can only play Do Re Mi; that is not a change of choice.
  const hear: Hear = recording ? saved.hear : 'solfa';
  const [tuning, setTuning] = useState(false);
  const [playing, setPlaying] = useState(false);
  const total = songLength(song);
  /** Exactly where the line is, in beats. The state below only changes every half beat. */
  const place = useRef((places.get(song.id) ?? 0) < total ? places.get(song.id) ?? 0 : 0);
  const [at, setAt] = useState(() => Math.floor(place.current * 2) / 2);
  const [count, setCount] = useState(0);
  const staff = useRef<StaffHandle>(null), player = useRef(new Player());
  const drag = useRef<{ x: number; from: number; moved: boolean; playing: boolean } | null>(null);
  useEffect(() => { staff.current?.setBeat(place.current); const p = player.current; return () => p.stop(); }, []);

  const move = (b: number) => { place.current = b; places.set(song.id, b); setAt(Math.floor(b * 2) / 2); staff.current?.setBeat(b); };
  const pause = () => { player.current.stop(); setPlaying(false); setCount(0); };
  const start = (mode = hear) => {
    setPlaying(true);
    player.current.play(song, recording?.wav, mode, place.current, { speed: settings().speed, sync: () => settings().sync, repeat: () => settings().repeat,
      onBeat: (b) => { setCount(b < 0 ? song.beats + Math.floor(b) + 1 : 0); move(Math.max(0, b)); }, onEnd: () => { pause(); move(0); } });
  };
  /** Moves the line, and carries on playing from there if it was playing. */
  const jump = (b: number, carryOn = playing) => { pause(); move(Math.max(0, Math.min(total - 0.5, b))); if (carryOn) start(); };
  const choose = (h: Hear) => { remember('hear', h); if (playing) start(h); };

  const faster = () => { remember('speed', SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]); if (playing) start(); };

  const down = (e: PointerEvent) => { if (e.button === 0 && notes.length) drag.current = { x: e.clientX, from: place.current, moved: false, playing }; };
  const over = (e: PointerEvent) => {
    const d = drag.current; if (!d || (!d.moved && Math.abs(e.clientX - d.x) < 6)) return;
    if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); pause(); }
    const b = staff.current?.beatAt(e.clientX, e.clientY); if (b != null) move(Math.min(total - 0.5, b));
  };
  const up = (e: PointerEvent) => { const d = drag.current; drag.current = null; const b = d && staff.current?.beatAt(e.clientX, e.clientY); if (d && b != null) jump(b, d.playing); };
  // The browser took over to scroll the page: put the line back.
  const cancelled = () => { const d = drag.current; drag.current = null; if (d?.moved) jump(d.from, d.playing); };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowRight: Math.floor(place.current) + 1, ArrowLeft: Math.ceil(place.current) - 1, Home: 0 }[e.key];
    if (to !== undefined) { e.preventDefault(); jump(to); } else if (e.key === ' ' && notes.length) { e.preventDefault(); if (playing) pause(); else start(); }
  };
  const nudge = (d: number) => remember('sync', Math.max(-200, Math.min(400, sync + d)));

  const notes = [...song.notes].sort((a, b) => a.start - b.start);
  const doubts = notes.filter((n) => n.unsure).length;
  const now = notes.find((n) => n.start <= at && at < n.start + n.len), bar = Math.floor(at / song.beats) + 1;
  const pitch = now && pitchOf(now.midi, song.key);
  return (
    <>
      <div className="bar"><IconButton icon="back" label={`Back to ${homeName()}`} onClick={() => go(homePath())} /><h1 className="grow">{song.name}</h1>{!ready && <button type="button" className="text-btn" onClick={() => swap(`/song/${song.id}/check`)}>{doubts ? `Check ${doubts} ${doubts === 1 ? 'note' : 'notes'}` : 'Fix notes'}</button>}</div>
      <main>
        <div className="heading"><Choice label="Notation style" value={look} onChange={(v: Look) => remember('look', v)} options={[['color', 'Colours'], ['shape', 'Shapes'], ['ink', 'Standard']]} /></div>
        <div className="scrub" role="slider" tabIndex={0} aria-label="Position" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at} aria-valuetext={`Bar ${bar}, beat ${Math.floor(at % song.beats) + 1}`}
          onPointerDown={down} onPointerMove={over} onPointerUp={up} onPointerCancel={cancelled} onKeyDown={key}>
          <Staff ref={staff} song={song} look={look} />
        </div>
      </main>
      <div className="dock panel">
        <div className="row playing">
          <IconButton icon="start" label="Back to start" disabled={at === 0} onClick={() => jump(0)} /><NonStop playing={playing} start={() => start()} disabled={!notes.length} />
          <div className="reading grow"><span className="big" style={{ color: pitch ? (pitch.syllable === 'mi' ? '#8A6400' : COLOR[pitch.syllable]) : undefined }}>{pitch?.name ?? 'Rest'}</span>
            <span className="muted">{count ? `Count ${count}` : `Bar ${bar}${now ? `, ${lengthName(now.len)}` : ''}`}</span></div>
          <button type="button" className={`icon-btn rate ${speed > 1 ? 'on' : ''}`} aria-label={`Speed ${speed}x`} data-tip="Speed" disabled={!notes.length} onClick={faster}>{speed}x</button>
          <IconButton icon="sync" label="Sound sync" aria-expanded={tuning} onClick={() => setTuning(!tuning)} />
        </div>
        {recording && <Choice label="What to hear" value={hear} onChange={choose} options={[['voice', 'My voice'], ['solfa', 'Do Re Mi'], ['both', 'Both']]} />}
        {ready && <Choice label="Voice" value={voice} onChange={(v) => { pause(); remember('voice', v); }} options={[['low', 'Low voice'], ['high', 'High voice']]} />}
        <div className="transport"><span className="side"><button type="button" className="text-btn with-icon" disabled={!notes.length} onClick={() => go(`/song/${song.id}/learn`)}><Icon name="steps" />Learn it</button></span>
          <RoundButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} disabled={!notes.length} onClick={() => (playing ? pause() : start())} />
          <span className="side"><button type="button" className="text-btn with-icon" disabled={!notes.length} onClick={() => go(`/song/${song.id}/sing`)}><Icon name="mic" />Sing it</button></span></div>
        {tuning && <div className="row"><span className="grow muted">Line too early or late?</span>
          <IconButton icon="minus" label="Move the line earlier" onClick={() => nudge(-20)} /><span className="sync">{sync > 0 ? '+' : ''}{sync} ms</span><IconButton icon="plus" label="Move the line later" onClick={() => nudge(20)} /></div>}
      </div>
    </>
  );
}
