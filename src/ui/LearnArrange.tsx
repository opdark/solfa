import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SCALE } from '../lessons/content';
import { BASS_TASKS, PATTERNS, TEXTURES, balanceTrouble, bassSong, chordsOf, lineSong, nearest, parallelSong, planSong, planTrouble, singable, smoothSong, weakQuestions, weakSong, weakness, type Chord4, type Weak } from '../music/arrange';
import { CHOIR_PIECES } from '../music/choir';
import { appTrack, type Track } from '../audio/mixer';
import { drum } from '../audio/beats';
import { Fresh, PartsPage, type Who } from './LearnParts';
import { NonStop, usePlay } from './BarPlay';
import { DRUMS, DRUM_NAMES, BassWriter, Grid, Layers, MixDesk, Planner, textureTones, useBeatTake, usePattern, type Takes } from './arrangeparts';
import { EarPage } from './partparts';
import { Dock, Keys, NoteKeys } from './lessonparts';
import { Choice, RoundButton } from './kit';

type PageProps = { page: number; nav: ReactNode };
const some = (n: number) => Math.floor(Math.random() * n);

export function FloorPage({ page, nav }: PageProps) {
  const [at, setAt] = useState(() => some(BASS_TASKS)), [who, setWho] = useState<Who>('both'), [line, setLine] = useState<'own' | 'walk'>('walk'), four = chordsOf(at, 4), fresh = <Fresh name="New chords" onClick={() => setAt((at + 1) % BASS_TASKS)} />;
  if (page === 0) return <PartsPage key={at} song={bassSong(four, four)} who={who} fresh={fresh} nav={nav} choice={<Choice label="Bass" value={who} onChange={setWho} options={[['both', 'With bass'], ['theirs', 'Without bass']]} />} />;
  if (page === 1) return <PartsPage key={line} song={lineSong(line === 'walk')} nav={nav} choice={<Choice label="Line" value={line} onChange={setLine} options={[['own', 'Own names'], ['walk', 'Smoother']]} />} />;
  return <BassWriter key={at} chords={four} live right={() => nav} />;
}

export function LeadingPage({ page, nav }: PageProps) {
  const [smooth, setSmooth] = useState('yes'), [apart, setApart] = useState('yes');
  if (page === 0) return <PartsPage key={smooth} song={smoothSong(smooth === 'yes')} nav={nav} choice={<Choice label="Movement" value={smooth} onChange={setSmooth} options={[['no', 'Jumpy'], ['yes', 'Smooth']]} />} />;
  if (page === 1) return <PartsPage key={apart} song={parallelSong(apart === 'yes')} nav={nav} choice={<Choice label="Movement" value={apart} onChange={setApart} options={[['no', 'Together'], ['yes', 'Apart']]} />} />;
  return <MendPage nav={nav} />;
}
const POINT = new Set(['b']);
/** Shows what is weak, and says so again for each note tried until it is mended. */
function MendPage({ nav }: { nav: ReactNode }) {
  const [w, setW] = useState<Weak>(() => weakQuestions()[0]), [now, setNow] = useState(w.b[w.voice]), b = w.b.map((m, i) => (i === w.voice ? now : m)) as Chord4, why = weakness(w.a, b, w.to, w.voice), song = weakSong(w, now);
  const { view, on, play, pause, jump } = usePlay(song, 'ink', true, false, 'both', { selected: POINT });
  const next = () => { let n = w; while (n.a === w.a && n.voice === w.voice) n = weakQuestions()[0]; pause(); jump(0); setW(n); setNow(n.b[n.voice]); };
  return (
    <>
      <div className="stage">{view}<div className="under"><Fresh name="New one" onClick={next} /></div></div>
      <Dock>
        <div className="reading"><strong role="status" className={`verdict ${why ? 'off' : ''}`}>{why ?? 'Smooth'}</strong></div>
        <NoteKeys onPick={(i) => { pause(); jump(0); setNow(nearest(w.a[w.voice], SCALE[i].name)); }} />
        <div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{nav}</div>
      </Dock>
    </>
  );
}

export function TexturePage({ page, nav }: PageProps) {
  const [piece, setPiece] = useState(() => some(CHOIR_PIECES)), [is, setIs] = useState(0), [plan, setPlan] = useState([0, 0, 0]), last = useRef(-1);
  if (page === 0) return <PartsPage key={`${piece}${is}`} song={planSong(piece, [is])} fresh={<Fresh name="New piece" onClick={() => setPiece((piece + 1) % CHOIR_PIECES)} />} nav={nav} choice={<Choice label="Texture" value={String(is)} onChange={(v) => setIs(Number(v))} options={TEXTURES.map((t, i) => [String(i), t])} />} />;
  if (page === 1) return <EarPage any={() => { last.current = last.current < 0 ? some(4) : (last.current + 1 + some(3)) % 4; return { piece: some(CHOIR_PIECES), is: last.current }; }} tones={textureTones} is={(q) => q.is} names={TEXTURES} label="Textures" className="four" say={(q) => ['Solo: one voice', 'Unison: all on one tune', 'Backing: short notes under the tune', 'Chords: all move together'][q.is]} nav={nav} />;
  const wrong = planTrouble(plan);
  return <Planner piece={piece} plan={plan} onPlan={setPlan} right={nav} say={<strong role="status" className={`verdict ${wrong ? 'off' : ''}`}>{wrong ?? 'Good shape'}</strong>} />;
}

export function DrumsPage({ page, nav }: PageProps) { return page === 0 ? <PadsPage nav={nav} /> : page === 1 ? <PatternPage nav={nav} /> : <TryPage nav={nav} />; }
function PadsPage({ nav }: { nav: ReactNode }) {
  const ctx = useRef<AudioContext>(undefined), [i, setI] = useState(0);
  useEffect(() => () => { if (ctx.current && ctx.current.state !== 'closed') void ctx.current.close(); }, []);
  const hit = (k: number) => { setI(k); ctx.current ??= new AudioContext({ latencyHint: 'interactive' }); void ctx.current.resume(); drum(ctx.current, ctx.current.destination, DRUMS[k], ctx.current.currentTime + .02); };
  return (
    <>
      <div className="stage"><Keys className="three pads" label="Sounds" names={[...DRUMS]} chosen={i} onPick={hit} /></div>
      <Dock><div className="reading"><span className="big">{DRUM_NAMES[i]}</span><span className="muted">{['Lips shut, then pop them', 'Teeth together, a short hiss', 'Back of the tongue, a sharp crack'][i]}</span></div><div className="transport"><span className="side" /><RoundButton icon="play" label="Hear it" onClick={() => hit(i)} />{nav}</div></Dock>
    </>
  );
}
function PatternPage({ nav }: { nav: ReactNode }) {
  const [p, setP] = useState(0), { on, now, play, pause, jump } = usePattern(p);
  return (
    <>
      <div className="stage"><Grid pattern={p} now={now} onPick={jump} /><div className="under"><Fresh name="New pattern" onClick={() => { pause(); jump(0); setP((p + 1) % PATTERNS.length); }} /></div></div>
      <Dock><div className="reading"><span className="big">{PATTERNS[p][now] || '\u00a0'}</span></div><div className="transport"><span className="side"><NonStop playing={on} start={play} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{nav}</div></Dock>
    </>
  );
}
function TryPage({ nav }: { nav: ReactNode }) {
  const [p, setP] = useState(0), [word, setWord] = useState(''), [good, setGood] = useState(false), { at, say, start, stop, error } = useBeatTake(p, 4, (items) => { const bad = items.find((x) => !x.ok); setGood(!bad); setWord(bad ? bad.detail : 'Kept'); });
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <Grid pattern={p} now={at === null || at < 0 ? -1 : at % 8} />}{at === null && <div className="under"><Fresh name="New pattern" onClick={() => { setWord(''); setP((p + 1) % PATTERNS.length); }} /></div>}</div>
      <Dock><div className="reading"><span className={`big ${at !== null || !word ? '' : good ? 'good' : 'fix'}`} role="status">{say ?? (word || '\u00a0')}</span></div><div className="transport"><span className="side" /><RoundButton icon={at === null ? 'mic' : 'stop'} label={at === null ? 'Start' : 'Stop'} onClick={() => { if (at !== null) { stop(); return; } setWord(''); void start(); }} />{nav}</div></Dock>
    </>
  );
}

export function RecordPage({ page, nav }: PageProps) {
  // The tune recorded on one page is the one the bass is added to on the next.
  const [piece] = useState(() => some(CHOIR_PIECES)), [takes, setTakes] = useState<Takes>([]), [tracks, setTracks] = useState<Track[]>(), [levels, setLevels] = useState([4, 7, 6, 3]);
  useEffect(() => { let gone = false; void Promise.all([0, 1, 2, 3].map((p) => appTrack(singable(piece, p)))).then((t) => { if (!gone) setTracks(t); }); return () => { gone = true; }; }, [piece]);
  if (page) return <Layers key={page} piece={piece} parts={page === 1 ? [0] : [0, 3]} takes={takes} onTakes={setTakes} right={nav} />;
  const wrong = balanceTrouble(levels);
  return tracks ? <MixDesk song={singable(piece, 0)} tracks={tracks} levels={levels} onLevels={setLevels} right={nav} say={<strong role="status" className={`verdict ${wrong ? 'off' : ''}`}>{wrong ?? 'Balanced'}</strong>} /> : null;
}
