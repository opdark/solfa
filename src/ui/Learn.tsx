import { useEffect, useRef, useState } from 'react';
import { practised, progress, type Progress } from '../db';
import { homeName, homePath } from './places';
import { DO_PLACE, READ_DO, READ_KEY, SCALE, SING_KEY, midiAt, nameAt, placeName, singDo, type Concept } from '../lessons/content';
import { IN_TUNE, inWords, judgeHold, judgeTaps, sungOff } from '../lessons/judge';
import { remember, settings, useSettings } from '../settings';
import { BarPlay, type Example } from './BarPlay';
import { EighthsPage, LettersPage, ScalePage, ClimbPage, SightPage, StepsPage } from './LearnReader';
import { DottedPage, DynamicsPage, LeapsPage, MetrePage, PhrasingPage } from './LearnMelody';
import { BassPage, OwnPage, RoundsPage, ThirdsPage, TuningPage } from './LearnParts';
import { AnyPage, BlendPage, CadencesPage, ChordsPage, MinorPage } from './LearnEnsemble';
import { DrumsPage, FloorPage, LeadingPage, RecordPage, TexturePage } from './LearnArrange';
import { COLOR } from './Staff';
import { Button, IconButton, RoundButton, go, swap } from './kit';
import { Dock, Ladder, NoteKeys, OneNote, ScaleStaff, Steps, TAP_BEAT, TapPad, VoiceChoice, rhythmSong, useDrill, useMic } from './lessonparts';

type PageProps = { nav: React.ReactNode };
const BEAT = TAP_BEAT;

function StaffPage({ page, nav }: PageProps & { page: number }) {
  const drill = useDrill(), [step, setStep] = useState(page ? DO_PLACE : 0), [climbing, setClimbing] = useState(false);
  const place = (s: number) => { if (s === step && !climbing) return; setClimbing(false); setStep(s); drill.play(READ_KEY, [{ midi: midiAt(s), at: 0, len: .7 }]); };
  const climb = () => { setClimbing(true); drill.play(READ_KEY, [0, 1, 2, 3, 4, 5, 6, 7, 8].map((s) => ({ midi: midiAt(s), at: s * .7, len: .62 })), { onTime: (t) => setStep(Math.max(0, Math.min(8, Math.floor(t / .7)))), onEnd: () => setClimbing(false) }); };
  return (
    <>
      <div className="stage"><OneNote step={step} onPlace={place} mark={page > 0 ? { step: DO_PLACE, text: 'Do' } : undefined} color={page > 0} label="Place on the staff" /></div>
      <Dock>
        <div className="reading"><span className="big">{placeName(step)}</span><span className="muted">{page ? nameAt(step) : 'Tap or drag the note'}</span></div>
        <div className="transport"><span className="side" />{page === 2 ? <RoundButton icon="play" label="Climb the staff" onClick={climb} /> : <RoundButton icon="play" label="Hear it" onClick={() => drill.play(READ_KEY, [{ midi: midiAt(step), at: 0, len: .9 }])} />}{nav}</div>
      </Dock>
    </>
  );
}

function SevenPage({ ink, nav }: PageProps & { ink: boolean }) {
  const drill = useDrill(), [i, setI] = useState(0), n = SCALE[i];
  const tone = (k: number, at: number, len = .8) => ({ midi: READ_DO + SCALE[k].up, at, len });
  const pick = (k: number) => { setI(k); drill.play(READ_KEY, [tone(k, 0)]); };
  return (
    <>
      <div className="stage"><ScaleStaff chosen={i} onPick={pick} ink={ink} /><NoteKeys chosen={i} onPick={pick} color={!ink} /></div>
      <Dock>
        <div className="reading"><span className="big" style={{ color: n.s === 'mi' ? '#8A6400' : COLOR[n.s] }}>{n.name}</span><span className="muted">{ink ? placeName(DO_PLACE + i) : n.feel}</span></div>
        <div className="transport"><span className="side"><Button className="listen" icon="play" onClick={() => drill.play(READ_KEY, i ? [tone(0, 0), tone(i, .9, 1.1)] : [tone(0, 0)])}>From Do</Button></span>
          <RoundButton icon="play" label="Hear all seven" onClick={() => drill.play(READ_KEY, SCALE.map((_, k) => tone(k, k * .7, .62)), { onTime: (t) => setI(Math.max(0, Math.min(6, Math.floor(t / .7)))) })} />{nav}</div>
      </Dock>
    </>
  );
}

function BeatPage({ nav }: PageProps) {
  const [word, setWord] = useState('');
  return (
    <>
      <div className="stage"><p className="big center" role="status">{word || '\u00a0'}</p>
        <TapPad onStart={() => setWord('')} onBeat={(off) => setWord(Math.abs(off - .06) <= .15 ? 'On the beat' : off > 0 ? 'Late' : 'Early')} /></div>
      <Dock><div className="transport"><span className="side" /><span className="round-gap" />{nav}</div></Dock>
    </>
  );
}

const LENGTHS: Example[] = [
  { tab: '4 beats', name: 'Whole note', say: 'One, two, three, four', lengths: [4] },
  { tab: '2 beats', name: 'Half note', say: 'One, two', lengths: [2, 2] },
  { tab: '1 beat', name: 'Quarter note', say: 'One', lengths: [1, 1, 1, 1] },
];

function RhythmPage({ nav }: PageProps) {
  const TRY = [[1, 1, 2, 4], [2, 2, 1, 1, 2], [4, 1, 1, 2]], [i, setI] = useState(0), [word, setWord] = useState<string>();
  const song = rhythmSong(TRY[i % TRY.length]);
  return (
    <>
      <div className="stage"><TapPad key={i} song={song} line startLabel={word && word !== 'Right' ? 'Try again' : 'Start'} onStart={() => setWord(undefined)} onDone={(p) => setWord(judgeTaps(song.notes, p) ?? 'Right')} />
        <p className={`verdict center ${word && word !== 'Right' ? 'off' : ''}`} role="status">{word ?? '\u00a0'}</p></div>
      <Dock><div className="transport"><span className="side"><button type="button" className="text-btn" onClick={() => { setWord(undefined); setI(i + 1); }}>New rhythm</button></span><span className="round-gap" />{nav}</div></Dock>
    </>
  );
}

/** Singing with the line: free, matching a note, or with the line hidden until the answer. */
function PitchPage({ mode, nav }: PageProps & { mode: 'free' | 'match' | 'blind' | /** Given only Do. */ 'find' }) {
  const { voice } = useSettings(), { mic, open, close, frame, error } = useMic(), drill = useDrill();
  const find = mode === 'find', blind = mode === 'blind' || find;
  const [i, setI] = useState(find ? 2 : 0), [on, setOn] = useState(false), [word, setWord] = useState(''), [good, setGood] = useState(false);
  const points = useRef<{ t: number; m: number | null }[]>([]), deaf = useRef(0), inside = useRef(0), timer = useRef(0);
  const target = singDo(voice) + SCALE[i].up;
  useEffect(() => () => clearTimeout(timer.current), []);
  frame.current = (f) => {
    const t = mic.current?.ctx.currentTime ?? 0;
    if (blind || t < deaf.current) return;
    const m = f.rms > .004 ? f.midi : null;
    points.current.push({ t, m }); points.current = points.current.slice(-160);
    if (mode === 'free') return;
    if (m === null) { inside.current = 0; return; }
    const off = m - target - 12 * Math.round((m - target) / 12), hit = Math.abs(off) <= IN_TUNE;
    // One steady second on the note means it is matched.
    inside.current = hit ? inside.current + 1 : Math.max(0, inside.current - 3);
    if (inside.current * 2048 / mic.current!.ctx.sampleRate > 1) setGood(true);
    setWord(hit ? 'In tune' : off > 0 ? 'Lower' : 'Higher');
  };
  const reset = () => { points.current = []; inside.current = 0; setGood(false); setWord(''); };
  /** The microphone waits until the example has faded, so it never marks the app's own voice. */
  const hear = (midi: number, then?: () => void) => { reset(); deaf.current = (mic.current?.ctx.currentTime ?? 0) + 1.5; drill.play(SING_KEY, [{ midi, at: 0, len: 1.1 }], { end: 1.35, onEnd: then }); };
  const pick = (k: number) => { clearTimeout(timer.current); setI(k); if (blind) setOn(false); if (find) { drill.stop(); reset(); } else hear(singDo(voice) + SCALE[k].up); };
  const begin = async () => {
    if (!blind && on) { close(); setOn(false); return; }
    reset(); const m = await open(); if (!m) return;
    setOn(true);
    if (mode === 'free') return;
    hear(find ? singDo(voice) : target, blind ? () => { setWord('Sing'); const from = m.ctx.currentTime; timer.current = window.setTimeout(() => { const off = sungOff(m.cut(from, m.ctx.currentTime), m.ctx.sampleRate, target); setWord(inWords(off)); setGood(off !== null && Math.abs(off) <= IN_TUNE); setOn(false); }, find ? 4000 : 2600); } : undefined);
  };
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : blind ? <p className="big center" role="status">{word || (on ? 'Listen' : '\u00a0')}</p> : <Ladder points={points} target={mode === 'free' ? undefined : target} />}
        {mode !== 'free' && <><VoiceChoice /><NoteKeys chosen={i} onPick={pick} color disabled={blind && on} /></>}</div>
      <Dock>
        {mode === 'match' && <div className="reading"><span className="big">{SCALE[i].name}</span><span className={`verdict ${good ? '' : 'off'}`} role="status">{good ? 'Matched' : word || '\u00a0'}</span></div>}
        <div className="transport"><span className="side">{(mode === 'match' || (find && !on)) && <Button className="listen" icon="play" onClick={() => hear(target)}>Hear it</Button>}</span>
          <RoundButton icon={on && !blind ? 'stop' : 'mic'} label={on && !blind ? 'Stop' : 'Sing'} disabled={on && blind} onClick={() => void begin()} />{nav}</div>
      </Dock>
    </>
  );
}

function BreathPage({ hiss, nav }: PageProps & { hiss: boolean }) {
  const drill = useDrill(), [t, setT] = useState<number | null>(null), out = 8, into = 4;
  const at = t === null ? 0 : t % (into + out), breathing = t !== null && at < into, size = t === null ? .45 : breathing ? .45 + .55 * (at / into) : 1 - .55 * ((at - into) / out);
  const stop = () => { drill.stop(); setT(null); };
  const start = () => { drill.play(SING_KEY, [], { clicks: [], end: (into + out) * 4, onTime: (s) => setT(Math.max(0, s)), onEnd: () => setT(null) }); setT(0); };
  return (
    <>
      <div className="stage"><div className="lung" role="img" aria-label="Breathing pace"><i style={{ transform: `scale(${size})` }} /><span className="big">{t === null ? '' : breathing ? 'In' : hiss ? 'Sss' : 'Out'}</span></div></div>
      <Dock>
        <div className="reading"><span className="big">{t === null ? '\u00a0' : breathing ? Math.floor(at) + 1 : Math.floor(at - into) + 1}</span><span className="muted">In for 4, out for 8</span></div>
        <div className="transport"><span className="side" /><RoundButton icon={t === null ? 'play' : 'stop'} label={t === null ? 'Start' : 'Stop'} onClick={t === null ? start : stop} />{nav}</div>
      </Dock>
    </>
  );
}

function HoldPage({ nav }: PageProps) {
  const { voice } = useSettings(), { mic, open, frame, error } = useMic(), drill = useDrill(), points = useRef<{ t: number; m: number | null }[]>([]), timer = useRef(0);
  const [from, setFrom] = useState<number | null>(null), [count, setCount] = useState(0), [word, setWord] = useState(''), listening = useRef(false), target = singDo(voice);
  useEffect(() => () => clearTimeout(timer.current), []);
  frame.current = (f) => { if (!listening.current) return; const t = mic.current!.ctx.currentTime; points.current.push({ t, m: f.rms > .004 ? f.midi : null }); points.current = points.current.slice(-220); setCount(Math.min(8, Math.floor((t - (from ?? t)) / BEAT) + 1)); };
  const begin = async () => {
    points.current = []; setWord('Listen'); setCount(0); const m = await open(); if (!m) { setWord(''); return; }
    drill.play(SING_KEY, [{ midi: target, at: 0, len: 1.2 }], { end: 1.6, onEnd: () => {
      const start = m.ctx.currentTime; setFrom(start); listening.current = true; setWord('Sing');
      timer.current = window.setTimeout(() => { listening.current = false; setFrom(null); const bad = judgeHold(m.cut(start, m.ctx.currentTime), m.ctx.sampleRate, BEAT, 8).filter((x) => !x.ok); setWord(bad.length ? bad[0].detail : 'Steady for 8 beats'); }, 9.5 * BEAT * 1000);
    } });
  };
  const busy = word === 'Listen' || word === 'Sing';
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <Ladder points={points} target={target} />}<VoiceChoice /></div>
      <Dock>
        <div className="reading"><span className="big" role="status">{word === 'Sing' && count ? count : word || '\u00a0'}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon="mic" label="Hold a note" disabled={busy} onClick={() => void begin()} />{nav}</div>
      </Dock>
    </>
  );
}

export function Learn({ concept, saved }: { concept: Concept; saved?: Progress }) {
  const last = concept.learn.length - 1, [page, setPage] = useState(saved && !saved.learned ? Math.min(last, saved.page) : 0);
  const turn = (p: number) => setPage(p);
  useEffect(() => { if (settings().lesson !== concept.id) remember('lesson', concept.id); }, []);
  useEffect(() => { void progress(concept.id, (now) => ({ page, learned: now.learned || page === last })); if (page === last) void practised('lesson'); }, [page]);
  const nav = <span className="side">{page < last ? <Button onClick={() => turn(page + 1)}>Next</Button> : <Button primary onClick={() => swap(`/lessons/${concept.id}/challenge`)}>Challenge</Button>}</span>;
  const body = {
    staff: () => <StaffPage key={page} page={page} nav={nav} />,
    seven: () => (page < 2 ? <SevenPage key={page} ink={page === 1} nav={nav} /> : <PitchPage mode="match" nav={nav} />),
    beat: () => (page === 0 ? <BeatPage nav={nav} /> : page === 1 ? <BarPlay label="Length" examples={LENGTHS} nav={nav} /> : <RhythmPage nav={nav} />),
    pitch: () => <PitchPage key={page} mode={(['free', 'match', 'blind'] as const)[page]} nav={nav} />,
    breath: () => (page < 2 ? <BreathPage key={page} hiss={page === 1} nav={nav} /> : <HoldPage nav={nav} />),
    letters: () => <LettersPage key={page} page={page} nav={nav} />,
    scale: () => (page === 0 ? <ScalePage nav={nav} /> : page === 1 ? <ClimbPage nav={nav} /> : <PitchPage mode="find" nav={nav} />),
    eighths: () => <EighthsPage page={page} nav={nav} />,
    steps: () => <StepsPage page={page} nav={nav} />,
    sight: () => <SightPage page={page} nav={nav} />,
    leaps: () => <LeapsPage key={page} page={page} nav={nav} />,
    dotted: () => <DottedPage page={page} nav={nav} />,
    metre: () => <MetrePage page={page} nav={nav} />,
    phrasing: () => <PhrasingPage page={page} nav={nav} />,
    tuning: () => <TuningPage key={page} page={page} nav={nav} />,
    rounds: () => <RoundsPage page={page} nav={nav} />,
    thirds: () => <ThirdsPage page={page} nav={nav} />,
    bass: () => <BassPage key={page} page={page} nav={nav} />,
    own: () => <OwnPage page={page} nav={nav} />,
    chords: () => <ChordsPage page={page} nav={nav} />,
    cadences: () => <CadencesPage page={page} nav={nav} />,
    minor: () => <MinorPage page={page} nav={nav} />,
    blend: () => <BlendPage key={page} page={page} nav={nav} />,
    any: () => <AnyPage page={page} nav={nav} />,
    floor: () => <FloorPage page={page} nav={nav} />,
    leading: () => <LeadingPage page={page} nav={nav} />,
    texture: () => <TexturePage page={page} nav={nav} />,
    drums: () => <DrumsPage key={page} page={page} nav={nav} />,
    record: () => <RecordPage page={page} nav={nav} />,
    dynamics: () => <DynamicsPage key={page} page={page} nav={nav} />,
  }[concept.id]();
  return (
    <>
      <div className="bar"><IconButton icon="back" label={page ? 'Previous' : `Back to ${homeName()}`} onClick={() => (page ? turn(page - 1) : go(homePath()))} /><h1 className="grow">{concept.name}</h1></div>
      <main className="lesson"><Steps of={last + 1} at={page} /><p className="say">{concept.learn[page]}</p>{body}</main>
    </>
  );
}
