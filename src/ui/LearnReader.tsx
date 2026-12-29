import { useRef, useState, type ReactNode } from 'react';
import { DO_ON, MOVES, READ_DO, READ_KEY, SCALE, SING_KEY, echoQuestions, letterAt, letterMidi, moveOf, placeName, singDo, type Move } from '../lessons/content';
import { IN_TUNE, LEAKED, judgeTaps, leaked } from '../lessons/judge';
import type { Song } from '../music/types';
import { assess, type Report } from '../audio/assess';
import { barTrouble } from '../music/bars';
import { sightTune } from '../music/library';
import { pitchOf } from '../music/theory';
import { useSettings } from '../settings';
import { BarPlay, Beats, NonStop, usePlay, type Example } from './BarPlay';
import { Dark, Dock, Ladder, NoteKeys, OneNote, ScaleStaff, TapPad, TwoNotes, VoiceChoice, rhythmSong, useDrill, useMic } from './lessonparts';
import type { Take } from '../audio/recorder';
import { useSinging } from './useSinging';
import { COLOR, Staff, type StaffHandle } from './Staff';
import { Button, Choice, RoundButton } from './kit';

type PageProps = { nav: ReactNode };
export const Verdict = ({ word, good }: { word: string; good: boolean }) => <p className={`verdict center ${good ? '' : 'off'}`} role="status">{word || '\u00a0'}</p>;
const newId = () => String(Math.random());

export function LettersPage({ page, nav }: PageProps & { page: number }) {
  const drill = useDrill(), [step, setStep] = useState(page ? 2 : 3), [home, setHome] = useState<keyof typeof DO_ON>('G');
  const { key, place, sig } = page === 2 ? DO_ON[home] : { key: 0, place: 5, sig: 0 as const };
  const hear = (s: number) => drill.play(key, [{ midi: letterMidi(s, sig), at: 0, len: .8 }]);
  const put = (s: number) => { if (s === step) return; setStep(s); hear(s); };
  const climb = () => drill.play(key, [0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ midi: letterMidi(s, sig), at: s * .7, len: .62 })), { onTime: (t) => setStep(Math.max(0, Math.min(8, Math.floor(t / .7)))) });
  return (
    <>
      <div className="stage"><OneNote step={step} onPlace={put} sig={sig} home={place} mark={page === 1 ? { step: 2, text: 'G' } : page === 2 ? { step: place, text: 'Do' } : undefined} color={page === 2} label="Place on the staff" />
        {page === 2 && <Choice label="Do is" value={home} onChange={(v) => { drill.stop(); setHome(v); }} options={[['C', 'Do is C'], ['F', 'Do is F'], ['G', 'Do is G']]} />}</div>
      <Dock>
        <div className="reading"><span className="big">{letterAt(step, sig)}</span><span className="muted">{page === 2 ? SCALE[(step - place + 7) % 7].name : placeName(step)}</span></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" onClick={climb}>All nine</Button></span><RoundButton icon="play" label="Hear it" onClick={() => hear(step)} />{nav}</div>
      </Dock>
    </>
  );
}

const EIGHT = [...SCALE, { ...SCALE[0], name: 'High Do', up: 12 }];
const FULL = [0, 1, 2, 3, 4, 5, 6, 7];
export function ScalePage({ nav }: PageProps) {
  const drill = useDrill(), [i, setI] = useState(0);
  const tone = (k: number, at: number, len = .8) => ({ midi: READ_DO + EIGHT[k].up, at, len });
  const from = (k: number) => drill.play(READ_KEY, FULL.slice(k).map((x, n) => tone(x, n * .7, .62)), { onTime: (t) => setI(Math.max(k, Math.min(7, k + Math.floor(t / .7)))) });
  const pick = (k: number) => { setI(k); drill.play(READ_KEY, [tone(k, 0)]); };
  const half = i === 2 || i === 6;
  return (
    <>
      <div className="stage"><ScaleStaff chosen={i} onPick={pick} high /><NoteKeys chosen={i} onPick={pick} color high /></div>
      <Dock>
        <div className="reading"><span className="big" style={{ color: i === 2 ? '#8A6400' : COLOR[EIGHT[i].s] }}>{EIGHT[i].name}</span><span className="muted">{i === 7 ? 'Home again' : `${half ? 'Half' : 'Whole'} step to ${EIGHT[i + 1].name}`}</span></div>
        <div className="transport"><span className="side">{i < 7 && <Button className="listen" icon="play" onClick={() => drill.play(READ_KEY, [tone(i, 0), tone(i + 1, .85)])}>To {EIGHT[i + 1].name}</Button>}</span><RoundButton icon="play" label={i && i < 7 ? `Climb from ${EIGHT[i].name}` : 'Hear the scale'} onClick={() => from(i === 7 ? 0 : i)} />{nav}</div>
      </Dock>
    </>
  );
}

/** Up and back down, one note after another. Each note moves on by itself once it is in tune. */
const PATH = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0];
export function ClimbPage({ nav }: PageProps) {
  const { voice } = useSettings(), { mic, open, close, frame, error } = useMic(), drill = useDrill();
  const [at, setAt] = useState(0), [on, setOn] = useState(false), [word, setWord] = useState(''), where = useRef(0), inside = useRef(0), deaf = useRef(0), points = useRef<{ t: number; m: number | null }[]>([]);
  const target = singDo(voice) + EIGHT[PATH[at]].up;
  const goTo = (k: number) => { where.current = k; inside.current = 0; points.current = []; setAt(k); };
  const hear = (midi: number) => { deaf.current = (mic.current?.ctx.currentTime ?? 0) + 1.3; points.current = []; inside.current = 0; drill.play(SING_KEY, [{ midi, at: 0, len: .9 }]); };
  frame.current = (f) => {
    const t = mic.current?.ctx.currentTime ?? 0; if (t < deaf.current) return;
    const m = f.rms > .004 ? f.midi : null, want = singDo(voice) + EIGHT[PATH[where.current]].up;
    points.current.push({ t, m }); points.current = points.current.slice(-160);
    if (m === null) { inside.current = 0; return; }
    const off = m - want - 12 * Math.round((m - want) / 12), hit = Math.abs(off) <= IN_TUNE;
    inside.current = hit ? inside.current + 1 : Math.max(0, inside.current - 3);
    setWord(hit ? 'In tune' : off > 0 ? 'Lower' : 'Higher');
    if (inside.current * 2048 / mic.current!.ctx.sampleRate < .45) return;
    if (where.current + 1 < PATH.length) goTo(where.current + 1); else { close(); setOn(false); setWord('Up and down, in tune'); goTo(0); }
  };
  const begin = async () => { if (on) { close(); setOn(false); setWord(''); return; } setWord(''); const m = await open(); if (!m) return; setOn(true); hear(singDo(voice) + EIGHT[PATH[where.current]].up); };
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <Ladder points={points} target={target} />}<VoiceChoice /><NoteKeys chosen={PATH[at]} onPick={(k) => { goTo(k); setWord(''); hear(singDo(voice) + EIGHT[k].up); }} color high /></div>
      <Dock>
        <div className="reading"><span className="big">{EIGHT[PATH[at]].name}</span><span className={`verdict ${word === 'Lower' || word === 'Higher' ? 'off' : ''}`} role="status">{word || '\u00a0'}</span></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" onClick={() => hear(target)}>Hear it</Button></span><RoundButton icon={on ? 'stop' : 'mic'} label={on ? 'Stop' : 'Sing'} onClick={() => void begin()} />{nav}</div>
      </Dock>
    </>
  );
}

const EIGHTHS: Example[] = [
  { tab: 'Beats', name: 'Quarter notes', say: 'One, two, three, four', lengths: [1, 1, 1, 1] },
  { tab: 'Half beats', name: 'Eighth notes', say: 'One-and, two-and, three-and, four-and', lengths: [.5, .5, .5, .5, .5, .5, .5, .5] },
  { tab: 'Both', name: 'Mixed', say: 'One, two-and, three, four-and', lengths: [1, .5, .5, 1, .5, .5] },
];
const RESTS: Example[] = [
  { tab: '2 beats', name: 'Half rest', say: 'One-two, (three, four)', lengths: [2, -2] },
  { tab: '1 beat', name: 'Quarter rest', say: 'One, (two), three, (four)', lengths: [1, -1, 1, -1] },
  { tab: 'Half beat', name: 'Eighth rest', say: 'One, (and), two, (and), three, four', lengths: [.5, -.5, .5, -.5, 1, 1] },
];
const PRESS = [[1, .5, .5, 1, -1], [.5, .5, 1, -1, 1], [2, -1, .5, .5], [.5, .5, .5, .5, 1, -1]];
export function EighthsPage({ page, nav }: PageProps & { page: number }) {
  if (page < 2) return <BarPlay key={page} label={page ? 'Rest' : 'Notes'} examples={page ? RESTS : EIGHTHS} nav={nav} />;
  return <PressPage key={page} make={() => (page === 3 ? echoQuestions() : PRESS).map((l) => rhythmSong(l))} echo={page === 3} nav={nav} />;
}
/** Rhythms to press, one after another. */
export function PressPage({ make, echo = false, nav }: PageProps & { make: () => Song[]; echo?: boolean }) {
  const [bars] = useState(make), [i, setI] = useState(0), [word, setWord] = useState<string>(), song = bars[i % bars.length];
  const next = () => { setWord(undefined); setI(i + 1); };
  return (
    <>
      <div className="stage">{echo && word !== undefined && <Staff song={song} look="ink" plain fill />}
        <TapPad key={i} song={song} echo={echo} line={!echo} startLabel={word && word !== 'Right' ? 'Try again' : 'Start'} onStart={() => setWord(undefined)} onDone={(p) => setWord(judgeTaps(song.notes, p) ?? 'Right')} />
        <Verdict word={word ?? ''} good={word === 'Right'} /></div>
      <Dock><div className="transport"><span className="side"><button type="button" className="text-btn" onClick={next}>New rhythm</button></span><span className="round-gap" />{nav}</div></Dock>
    </>
  );
}

const icons = ['up', 'down', 'up', 'down'];
export const MoveKeys = ({ onPick, chosen, disabled }: { onPick: (i: number) => void; chosen?: number; disabled?: boolean }) => (
  <div className="pair" role="group" aria-label="Moves">{MOVES.map((m, i) => <Button key={m} icon={icons[i]} className={chosen === i ? 'chosen' : ''} aria-pressed={chosen === undefined ? undefined : chosen === i} disabled={disabled} onClick={() => onPick(i)}>{m}</Button>)}</div>
);
export const moveTones = (m: Move) => [{ midi: READ_DO + SCALE[m.from].up, at: 0, len: .8 }, { midi: READ_DO + SCALE[m.to].up, at: .9, len: 1 }];
export function StepsPage({ page, nav }: PageProps & { page: number }) {
  return page < 2 ? <MovePage key={page} ear={page === 1} nav={nav} /> : <GuessPage nav={nav} />;
}
function MovePage({ ear, nav }: PageProps & { ear: boolean }) {
  const drill = useDrill(), [m, setM] = useState<Move>({ by: 'eye', from: 0, to: ear ? 2 : 1, is: ear ? 2 : 0 });
  const pick = (is: number) => { let n = moveOf(is, 'eye'); while (n.from === m.from && n.is === m.is) n = moveOf(is, 'eye'); setM(n); drill.play(READ_KEY, moveTones(n)); };
  const between = m.is > 1 ? (m.from + m.to) / 2 : null;
  return (
    <>
      <div className="stage">{!ear && <TwoNotes move={m} />}<MoveKeys chosen={m.is} onPick={pick} /></div>
      <Dock>
        <div className="reading"><span className="big">{SCALE[m.from].name} to {SCALE[m.to].name}</span><span className="muted">{between === null ? 'Next door' : `Misses ${SCALE[between].name}`}</span></div>
        <div className="transport"><span className="side">{ear && between !== null && <Button className="listen" icon="play" onClick={() => drill.play(READ_KEY, [m.from, between, m.to].map((s, i) => ({ midi: READ_DO + SCALE[s].up, at: i * .7, len: .62 })))}>Fill it in</Button>}</span>
          <RoundButton icon="play" label="Hear it" onClick={() => drill.play(READ_KEY, moveTones(m))} />{nav}</div>
      </Dock>
    </>
  );
}
function GuessPage({ nav }: PageProps) {
  const drill = useDrill(), fresh = () => moveOf(Math.floor(Math.random() * 4), 'ear'), [m, setM] = useState(fresh), [said, setSaid] = useState<number>(), [heard, setHeard] = useState(false);
  const play = () => { setHeard(true); let n = m; if (said !== undefined) { n = fresh(); setM(n); setSaid(undefined); } drill.play(READ_KEY, moveTones(n)); };
  const right = said === m.is;
  return (
    <>
      <div className="stage">{said !== undefined && <TwoNotes move={m} />}<Verdict word={said === undefined ? '' : right ? `Right. ${SCALE[m.from].name} to ${SCALE[m.to].name}.` : `${MOVES[m.is]}. ${SCALE[m.from].name} to ${SCALE[m.to].name}.`} good={right} /><MoveKeys disabled={!heard || said !== undefined} onPick={setSaid} /></div>
      <Dock><div className="transport"><span className="side">{said !== undefined && <Button className="listen" icon="play" onClick={() => drill.play(READ_KEY, moveTones(m))}>Again</Button>}</span><RoundButton icon="play" label={said === undefined ? 'Hear it' : 'Next one'} onClick={play} />{nav}</div></Dock>
    </>
  );
}

const useTune = () => { const { voice } = useSettings(), [id, setId] = useState(newId); return { id, song: sightTune(id, 2, voice, 2), next: () => setId(newId()) }; };
export function SightPage({ page, nav }: PageProps & { page: number }) {
  const { id, song, next } = useTune(), { voice } = useSettings(), fresh = <button type="button" className="text-btn" onClick={next}>New tune</button>;
  const Page = [NamePage, ThinkPage, SingPage][page];
  return <Page key={id + voice + page} song={song} fresh={fresh} nav={nav} />;
}
type TuneProps = PageProps & { song: Song; fresh: ReactNode };
function NamePage({ song, fresh, nav }: TuneProps) {
  const drill = useDrill(), [i, setI] = useState(0), [shown, setShown] = useState(false), note = song.notes[i];
  const pick = (id: string) => { setI(song.notes.findIndex((n) => n.id === id)); setShown(false); };
  const step = (n: number) => pitchOf(song.notes[n].midi, song.key).step, d = i ? step(i) - step(i - 1) : 0;
  return (
    <>
      <div className="stage"><Staff song={song} look="ink" plain fill selected={new Set([note.id])} onPick={pick} />
        <NoteKeys onPick={(k) => { setShown(true); drill.play(song.key, [{ midi: note.midi, at: 0, len: .6 }]); if (SCALE[k].s === pitchOf(note.midi, song.key).syllable && i + 1 < song.notes.length) { setI(i + 1); setShown(false); } }} /></div>
      <Dock>
        <div className="reading"><span className="big">{shown ? pitchOf(note.midi, song.key).name : `Note ${i + 1}`}</span><span className="muted">{!i ? 'Tunes often start on Do' : d === 0 ? 'Same note again' : `${Math.abs(d) === 1 ? 'Step' : 'Skip'} ${d > 0 ? 'up' : 'down'}`}</span></div>
        <div className="transport"><span className="side">{fresh}</span><RoundButton icon="play" label="Hear this note" onClick={() => drill.play(song.key, [{ midi: note.midi, at: 0, len: .8 }])} />{nav}</div>
      </Dock>
    </>
  );
}
function ThinkPage({ song, fresh, nav }: TuneProps) {
  const { view, on, beat, play, pause } = usePlay(song, 'ink', true), { voice } = useSettings();
  return (
    <>
      <div className="stage">{view}<div className="under">{fresh}<NonStop playing={!!on} start={() => play('silent', singDo(voice))} /></div></div>
      <Dock>
        <div className="reading"><span className="big">{on === 'silent' ? 'Think' : on ? 'Listen' : '\u00a0'}</span><Beats at={beat} /></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" disabled={!!on} onClick={() => play('sound')}>Check it</Button></span>
          <RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Think it through'} onClick={() => (on ? pause() : play('silent', singDo(voice)))} />{nav}</div>
      </Dock>
    </>
  );
}
export function SingPage({ song, fresh, nav, judge = (r) => barTrouble(song, r), praise = 'Every note right', above, home, fixed }: TuneProps & { /** The part sets the octave, so there is no voice to choose. */ fixed?: boolean; /** The note given first, when it is not Do. */ home?: number; above?: ReactNode; judge?: (report: Report | null, take: Take) => string | null; praise?: string }) {
  const [word, setWord] = useState(''), [good, setGood] = useState(false), staff = useRef<StaffHandle>(null);
  const { phase, setPhase, error, start, lead, pulse, tooQuiet, counting, gone } = useSinging(song, { home, onLive: (b) => staff.current?.follow(b), onTake: (take) => {
    const wrong = leaked(song, take.pcm, take.rate, take.zero) ? LEAKED : judge(assess(song, take.pcm, take.rate, take.zero), take); if (gone.current) return;
    setGood(!wrong); setWord(wrong ?? praise); setPhase('ready');
  } });
  const busy = phase === 'starting' || phase === 'singing' || phase === 'marking';
  return (
    <>
      <div className={`stage ${song.others && song.others.length > 1 ? 'wide' : ''}`}>{!busy && above}{phase === 'failed' ? <p className="empty" role="alert">{error}</p> : <Staff ref={staff} song={song} look="ink" plain fill />}{song.others && <Dark many={song.others.length > 1} />}{!busy && !fixed && <VoiceChoice />}</div>
      <Dock>
        <div className="reading"><span className={`big ${busy ? '' : good ? 'good' : 'fix'} ${word === LEAKED ? 'long' : ''}`} role="status">{busy ? (phase === 'marking' ? '\u00a0' : lead ?? 'Sing') : word || '\u00a0'}</span><Beats at={phase === 'singing' ? pulse : null} />
          <span className="muted hint">{phase === 'singing' && !counting && tooQuiet ? 'Too quiet. Move closer.' : ''}</span></div>
        <div className="transport"><span className="side">{!busy && fresh}</span><RoundButton icon="mic" label="Sing" disabled={busy} onClick={() => { setWord(''); void start(); }} />{nav}</div>
      </Dock>
    </>
  );
}
