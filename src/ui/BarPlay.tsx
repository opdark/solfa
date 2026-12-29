import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Note, Song } from '../music/types';
import { countsOf, sounded } from '../music/theory';
import { fullness, levelAt } from '../music/level';
import { rhythmSong, useDrill, Dock } from './lessonparts';
import { Staff, type Look, type StaffHandle } from './Staff';
import { remember, settings, useSettings } from '../settings';
import { Choice, IconButton, RoundButton } from './kit';

/** Round and round until paused. Turning it on starts playing; turning it off lets this time through finish. */
export function NonStop({ playing, start, disabled }: { playing: boolean; start: () => void; disabled?: boolean }) {
  const { repeat } = useSettings();
  return <IconButton icon="repeat" label="Play non-stop" aria-pressed={repeat} disabled={disabled} onClick={() => { remember('repeat', !repeat); if (!repeat && !playing) start(); }} />;
}

interface ScrubProps { song: Song; look: Look; plain: boolean; staff: RefObject<StaffHandle | null>; place: RefObject<number>; at: number; total: number; selected?: ReadonlySet<string>; /** Goes there, still playing if it was. */ jump: (b: number) => void; /** Goes there and waits. */ grab: (b: number) => void; onNote?: (beat: number) => void }
/** A staff whose line can be tapped or dragged to any point. */
export function Scrub({ song, look, plain, staff, place, at, total, selected, jump, grab, onNote }: ScrubProps) {
  const dragging = useRef(false), touch = (e: PointerEvent) => { const b = staff.current?.beatAt(e.clientX, e.clientY); if (b != null) { jump(b); onNote?.(b); } };
  const key = (e: KeyboardEvent) => { const to = { ArrowRight: Math.floor(place.current) + 1, ArrowLeft: Math.ceil(place.current) - 1, Home: 0 }[e.key]; if (to !== undefined) { e.preventDefault(); jump(to); } };
  return (
    <div className="scrub" role="slider" tabIndex={0} aria-label="Position" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at} aria-valuetext={`Beat ${Math.floor(at) + 1}`} onKeyDown={key}
      onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (dragging.current && e.buttons) { const b = staff.current?.beatAt(e.clientX, e.clientY); if (b != null && b !== place.current) grab(b); } }}
      onPointerUp={(e) => { if (dragging.current) touch(e); dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
      <Staff ref={staff} song={song} look={look} plain={plain} fill selected={selected} />
    </div>
  );
}
/** Plays a short example with clicks. It can be paused, and started from any point tapped on the staff. */
export function usePlay(song: Song, look: Look, plain = false, /** Sing every note apart from the next. */ apart = false, /** Which part of two to hear. */ who: 'both' | 'mine' | 'theirs' = 'both', { selected, onNote }: { selected?: ReadonlySet<string>; /** Called with the bar when the staff is tapped. */ onNote?: (beat: number) => void } = {}) {
  const drill = useDrill(), staff = useRef<StaffHandle>(null), place = useRef(0);
  const [on, setOn] = useState<'sound' | 'silent' | null>(null), [beat, setBeat] = useState<number | null>(null), [at, setAt] = useState(0);
  const { step, per, strong } = countsOf(song), n = song.beats, pace = 60 / song.bpm, theirs = (song.others ?? []).flatMap((o) => o.notes), parts = sounded([...(who === 'theirs' ? [] : song.notes), ...(who === 'mine' ? [] : theirs)]), total = Math.ceil(Math.max((song.bars ?? 0) * song.beats, ...[...song.notes, ...theirs].map((x) => x.start + x.len)) / n) * n, full = fullness(parts);
  const move = (b: number) => { place.current = b; setAt(Math.floor(b * 2) / 2); staff.current?.setBeat(b); };
  useEffect(() => { staff.current?.setBeat(0); }, []);
  const pause = () => { drill.stop(); setOn(null); setBeat(null); };
  /** `home` sounds first, before the count. */
  const play = (how: 'sound' | 'silent' = 'sound', home?: number) => {
    const from = place.current, first = home !== undefined && from === 0 ? 2 : 0, lead = first + (from > 0 ? 0 : n), begin = Math.ceil(from / step - 1e-6) * step;
    const clicks = (a: number, b: number, lead: number) => Array.from({ length: Math.round((b - a) / step) }, (_, i) => (lead + i * step) * pace), count = (b: number) => ((Math.floor(b / step) % per) + per) % per;
    // A phrase runs on smoothly, then leaves room for a breath.
    const held = (x: Note) => apart ? x.len * .5 : song.phrases ? (song.phrases.some(([, end]) => end === x.start + x.len) ? x.len - .45 : x.len - .01) : x.len - .05 / pace;
    setOn(how);
    const sung = (from: number, lead: number) => how === 'silent' ? [] : parts.filter((x) => x.start + x.len - from > .05).map((x) => { const s = Math.max(from, x.start); return { midi: x.midi, at: (lead + s - from) * pace, len: Math.max(.09, (x.start + held(x) - s) * pace), ...(song.loudness || full < 1 ? { vol: (song.loudness ? [levelAt(song, s), levelAt(song, x.start + x.len)] : [1, 1]).map((v) => v * full) as [number, number] } : {}) }; });
    drill.play(song.key, [
      ...(first ? [{ midi: home!, at: 0, len: 1.6 * pace }] : []),
      ...sung(from, lead),
    ], {
      clicks: [...(from > 0 ? [] : clicks(0, n, first)), ...clicks(begin, total, lead + begin - from)], strong: from > 0 ? 0 : strong, end: (lead + total - from) * pace,
      onTime: (t) => { const b = from + t / pace - lead; setBeat(b < -n ? null : count(b)); move(Math.max(from, Math.min(total - .01, b))); },
      again: { wanted: () => settings().repeat, tones: sung(0, 0), clicks: clicks(0, total, 0), strong, end: total * pace, onTime: (t) => { const b = Math.max(0, Math.min(total - .01, t / pace)); setBeat(count(b)); move(b); } },
      onEnd: () => { pause(); move(0); },
    });
  };
  const jump = (b: number) => { const was = on; pause(); move(Math.max(0, Math.min(total - .5, b))); if (was) play(was); };
  // Changing the part while it plays carries on from the same place.
  useEffect(() => { if (on) play(on); }, [who]);
  const view = <Scrub {...{ song, look, plain, staff, place, at, total, selected }} jump={jump} grab={(b) => { pause(); move(b); }} onNote={onNote} />;
  return { view, on, beat, play, pause, at, jump };
}

export const Beats = ({ of = 4, at }: { of?: number; at: number | null }) => <span className="dots" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i === at ? 'on' : ''} />)}</span>;

export interface Example { tab: string; name: string; say: string; lengths: number[]; time?: Pick<Song, 'beats' | 'six'>; loudness?: Song['loudness'] }
/** One bar for each choice, with the words to count. */
export function BarPlay({ label, examples, nav }: { label: string; examples: Example[]; nav: ReactNode }) {
  const [i, setI] = useState(0);
  return <OneBar key={i} example={examples[i]} nav={nav} choice={<Choice label={label} value={String(i)} onChange={(v) => setI(Number(v))} options={examples.map((e, k) => [String(k), e.tab])} />} />;
}
function OneBar({ example, choice, nav }: { example: Example; choice: ReactNode; nav: ReactNode }) {
  const [song] = useState((): Song => ({ ...rhythmSong(example.lengths, example.time), loudness: example.loudness })), { view, on, beat, play, pause } = usePlay(song, 'color');
  return (
    <>
      <div className="stage">{choice}{view}</div>
      <Dock>
        <div className="reading"><span className="big">{example.name}</span><Beats of={countsOf(song).per} at={beat} /><span className="muted">“{example.say}”</span></div>
        <div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{nav}</div>
      </Dock>
    </>
  );
}
