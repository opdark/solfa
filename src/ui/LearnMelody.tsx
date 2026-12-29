import { useRef, useState, type ReactNode } from 'react';
import { SIGNS, SING_KEY, TIMES, leapQuestions, metreQuestions, noteName, noteUp, singDo, type Leap } from '../lessons/content';
import { judgePhrases, type Swell } from '../lessons/judge';
import { PHRASE_TUNES, phraseTune } from '../music/library';
import { useSettings } from '../settings';
import { BarPlay, Beats, NonStop, usePlay, type Example } from './BarPlay';
import { PressPage, SingPage, Verdict } from './LearnReader';
import { Dock, Keys, VoiceChoice, rhythmSong, useDrill } from './lessonparts';
import { LeapStaff, SWELLS, SwellShape, timeTones, useLeap, useSwell } from './melodyparts';
import { Staff, type StaffHandle } from './Staff';
import { Button, Choice, RoundButton } from './kit';

type PageProps = { nav: ReactNode };
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

const FAR = [3, 4, 5, 7];
/** See and hear a leap, then sing it, then read a new one. */
export function LeapsPage({ page, nav }: PageProps & { page: number }) {
  const { voice } = useSettings(), { drill, turn, ask, stop, error } = useLeap(), read = page === 2;
  const [far, setFar] = useState(4), [way, setWay] = useState<'up' | 'down'>('up'), [fresh, setFresh] = useState<Leap>(() => leapQuestions()[0]), [word, setWord] = useState<string | null>();
  const leap = read ? fresh : way === 'up' ? { from: 0, to: far } : { from: far, to: 0 }, midi = (i: number) => singDo(voice) + noteUp(i);
  const tones = (l: Leap) => [{ midi: midi(l.from), at: 0, len: .8 }, { midi: midi(l.to), at: .9, len: 1 }];
  const pick = (f: number, w: 'up' | 'down') => { stop(); setWord(undefined); setFar(f); setWay(w); drill.play(SING_KEY, tones(w === 'up' ? { from: 0, to: f } : { from: f, to: 0 })); };
  const d = Math.sign(leap.to - leap.from), between = Array.from({ length: Math.abs(leap.to - leap.from) - 1 }, (_, i) => leap.from + d * (i + 1));
  const fill = () => drill.play(SING_KEY, [leap.from, ...between, leap.to].map((s, i) => ({ midi: midi(s), at: i * .5, len: .46 })));
  const name = capital(`${noteName(leap.from)} to ${noteName(leap.to)}`), done = word !== undefined;
  return (
    <>
      <div className="stage">{error ? <p className="empty" role="alert">{error}</p> : <LeapStaff leap={leap} />}
        {!read && <><Choice label="Direction" value={way} onChange={(v) => pick(far, v)} options={[['up', 'Up from Do'], ['down', 'Down to Do']]} /><Keys className="four" label="Leaps" names={FAR.map((f) => capital(noteName(f)))} chosen={FAR.indexOf(far)} disabled={!!turn} onPick={(i) => pick(FAR[i], way)} /></>}
        {page > 0 && <VoiceChoice disabled={!!turn} />}</div>
      <Dock>
        <div className="reading">{page === 0 ? <><span className="big">{name}</span><span className="muted">Misses {between.map((s) => noteName(s)).join(', ')}</span></>
          : <><span className={`big ${turn ? '' : word ? 'fix' : 'good'}`} role="status">{turn === 'listen' ? 'Listen' : turn === 'sing' ? 'Sing both' : done ? word ?? 'Landed' : '\u00a0'}</span><span className="muted">{read && !done ? '\u00a0' : name}</span></>}</div>
        <div className="transport"><span className="side">{page === 0 ? <Button className="listen" icon="play" onClick={fill}>Fill it in</Button> : read ? <button type="button" className="text-btn" disabled={!!turn} onClick={() => { drill.stop(); setWord(undefined); let n = fresh; while (n.from === fresh.from && n.to === fresh.to) n = leapQuestions()[0]; setFresh(n); }}>New leap</button> : <Button className="listen" icon="play" disabled={!!turn} onClick={() => drill.play(SING_KEY, tones(leap))}>Hear it</Button>}</span>
          {page === 0 ? <RoundButton icon="play" label="Hear it" onClick={() => drill.play(SING_KEY, tones(leap))} /> : <RoundButton icon="mic" label="Sing" disabled={!!turn} onClick={() => { setWord(undefined); void ask(leap, setWord); }} />}{nav}</div>
      </Dock>
    </>
  );
}

const DOTS: Example[] = [
  { tab: 'Dotted half', name: '2 + 1 = 3 beats', say: 'One, two, three, four', lengths: [3, 1] },
  { tab: 'Dotted quarter', name: '1 + ½ = 1½ beats', say: 'One, two-and, three, four', lengths: [1.5, .5, 1, 1] },
];
const TIES: Example[] = [
  { tab: 'Over the bar', name: '1 + 1 = 2 beats', say: 'One, two, three, four, (one), two, three, four', lengths: [2, 1, 2, 1, 2] },
  { tab: 'In the bar', name: '½ + 2 = 2½ beats', say: 'One-and, (two, three), four', lengths: [.5, 2.5, 1] },
];
const HOLDS = [[3, 1, 1.5, .5, 2], [1, 1, 1, 2, 1, 2], [1.5, .5, 1.5, .5, 4], [2, 1, 2, 1, 2], [1.5, .5, 1, 3, 2]];
export function DottedPage({ page, nav }: PageProps & { page: number }) {
  return page < 2 ? <BarPlay key={page} label={page ? 'Tie' : 'Dot'} examples={page ? TIES : DOTS} nav={nav} /> : <PressPage key={page} make={() => HOLDS.map((l) => rhythmSong(l))} nav={nav} />;
}

const WALTZ = { beats: 3 as const }, SIX = { beats: 3 as const, six: true };
const COUNTS: Example[] = [
  { tab: '3/4', name: 'Three beats', say: 'One, two, three', lengths: [1, 1, 1, 2, 1], time: WALTZ },
  { tab: '4/4', name: 'Four beats', say: 'One, two, three, four', lengths: [1, 1, 1, 1, 2, 2] },
];
const SIXES: Example[] = [
  { tab: 'All six', name: 'Six quick beats', say: 'One, two, three, four, five, six', lengths: [.5, .5, .5, .5, .5, .5], time: SIX },
  { tab: 'Long, short', name: 'Rocking', say: 'One, (two), three, four, (five), six', lengths: [1, .5, 1, .5], time: SIX },
  { tab: 'Two', name: 'Two slow pulses', say: 'One, (two, three), four, (five, six)', lengths: [1.5, 1.5], time: SIX },
];
export function MetrePage({ page, nav }: PageProps & { page: number }) {
  if (page < 2) return <BarPlay key={page} label="Time" examples={page ? SIXES : COUNTS} nav={nav} />;
  return page === 2 ? <PressPage key={page} make={() => { const [a, b, c, d] = metreQuestions().tap; return [a, c, b, d].map((q) => rhythmSong(q.lengths, q.six ? SIX : WALTZ)); }} nav={nav} /> : <TimePage nav={nav} />;
}
const HOW = ['One low note, two light', 'One low note, three light', 'Two quick threes'];
function TimePage({ nav }: PageProps) {
  const drill = useDrill(), any = () => Math.floor(Math.random() * 3), [is, setIs] = useState(any), [said, setSaid] = useState<number>(), [heard, setHeard] = useState(false);
  const play = () => { let n = is; if (said !== undefined) { n = any(); setIs(n); setSaid(undefined); } setHeard(true); drill.play(SING_KEY, timeTones(n)); };
  return (
    <>
      <div className="stage"><Verdict word={said === undefined ? '' : `${said === is ? 'Right' : TIMES[is]}. ${HOW[is]}.`} good={said === is} /><Keys className="times" label="Times" names={TIMES} disabled={!heard || said !== undefined} onPick={setSaid} /></div>
      <Dock><div className="transport"><span className="side">{said !== undefined && <Button className="listen" icon="play" onClick={() => drill.play(SING_KEY, timeTones(is))}>Again</Button>}</span><RoundButton icon="play" label={said === undefined ? 'Hear it' : 'Next one'} onClick={play} />{nav}</div></Dock>
    </>
  );
}

export function PhrasingPage({ page, nav }: PageProps & { page: number }) {
  const { voice } = useSettings(), [at, setAt] = useState(() => Math.floor(Math.random() * PHRASE_TUNES)), song = phraseTune(at, voice);
  const fresh = <button type="button" className="text-btn" onClick={() => setAt((at + 1) % PHRASE_TUNES)}>New tune</button>, key = `${page}-${at}-${voice}`;
  if (page === 0) return <HearPhrases key={key} song={song} fresh={fresh} nav={nav} />;
  if (page === 1) return <FindBreath key={key} song={song} fresh={fresh} nav={nav} />;
  return <SingPage key={key} song={song} fresh={fresh} nav={nav} praise="Two phrases, two breaths" judge={(r) => { const bad = judgePhrases(song, r).find((x) => !x.ok); return bad ? `${bad.label}: ${bad.detail.toLowerCase().replace(/after (.)/, (_, c: string) => `after ${c.toUpperCase()}`)}` : null; }} />;
}
type TuneProps = PageProps & { song: ReturnType<typeof phraseTune>; fresh: ReactNode };
function HearPhrases(props: TuneProps) {
  const [how, setHow] = useState<'phrases' | 'apart'>('phrases');
  return <HearTune key={how} {...props} apart={how === 'apart'} choice={<Choice label="How" value={how} onChange={setHow} options={[['phrases', 'In phrases'], ['apart', 'Note by note']]} />} />;
}
function HearTune({ song, fresh, nav, apart, choice }: TuneProps & { apart: boolean; choice: ReactNode }) {
  const { view, on, beat, play, pause } = usePlay(song, 'ink', true, apart);
  return (
    <>
      <div className="stage">{choice}{view}<div className="under">{fresh}</div></div>
      <Dock><div className="reading"><Beats at={beat} /></div><div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} />{nav}</div></Dock>
    </>
  );
}
function FindBreath({ song, fresh, nav }: TuneProps) {
  const drill = useDrill(), staff = useRef<StaffHandle>(null), place = useRef(0), [on, setOn] = useState(false), [chose, setChose] = useState<string>(), pace = 60 / song.bpm, end = song.phrases![0][1], answer = song.notes.find((n) => n.start + n.len === end)!, right = chose === answer.id, total = song.phrases![1][1];
  const move = (b: number) => { place.current = b; staff.current?.setBeat(b); }, pause = () => { drill.stop(); setOn(false); };
  // Starts from the note that was tapped, or from where it was paused.
  const play = () => { const from = place.current; setOn(true); drill.play(song.key, song.notes.filter((n) => n.start + n.len > from + .05).map((n) => { const s = Math.max(from, n.start); return { midi: n.midi, at: (s - from) * pace, len: (n.start + n.len - s) * pace - .03 }; }), { end: (total - from) * pace, onTime: (t) => move(Math.max(from, Math.min(total - .01, from + t / pace))), onEnd: () => { pause(); move(0); staff.current?.setBeat(null); } }); };
  const pick = (id: string) => { pause(); setChose(id); move(song.notes.find((n) => n.id === id)!.start); };
  return (
    <>
      <div className="stage"><Staff ref={staff} song={right ? song : { ...song, phrases: undefined }} look="ink" plain fill selected={new Set(chose ? [chose] : [])} onPick={pick} /><Verdict word={!chose ? '' : right ? 'Right. The long note ends the phrase.' : 'Not there. Look for the longest note.'} good={right} /></div>
      <Dock><div className="transport"><span className="side">{fresh}</span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Hear it'} onClick={on ? pause : play} />{nav}</div></Dock>
    </>
  );
}

const LEVELS: Example[] = ([['p', 'Piano', 'Soft'], ['mp', 'Mezzo piano', 'Fairly soft'], ['mf', 'Mezzo forte', 'Fairly loud'], ['f', 'Forte', 'Loud']] as const).map(([sign, name, say]) => ({ tab: sign, name, say, lengths: [1, 1, 1, 1], loudness: [{ at: 0, sign }] }));
const PINS: Example[] = [
  { tab: 'Crescendo', name: SIGNS[2].name, say: 'Little by little', lengths: [1, 1, 1, 1, 2, 2], loudness: [{ at: 0, to: 8, sign: '<' }] },
  { tab: 'Diminuendo', name: SIGNS[3].name, say: 'Little by little', lengths: [1, 1, 1, 1, 2, 2], loudness: [{ at: 0, to: 8, sign: '>' }] },
];
export function DynamicsPage({ page, nav }: PageProps & { page: number }) {
  if (page < 2) return <BarPlay key={page} label="Loudness" examples={page ? PINS : LEVELS} nav={nav} />;
  return <SwellPage key={page} shapes={page === 2 ? ['step'] : ['grow', 'fade']} nav={nav} />;
}
function SwellPage({ shapes, nav }: PageProps & { shapes: Swell[] }) {
  const { run, stop, busy, word, points, error } = useSwell(), [shape, setShape] = useState(shapes[0]), [wrong, setWrong] = useState<string | null>();
  const pick = (s: Swell) => { stop(); points.current = []; setWrong(undefined); setShape(s); };
  return (
    <>
      <div className="stage">{shapes.length > 1 && <Choice label="Change" value={shape} onChange={pick} options={shapes.map((s) => [s, SWELLS[s].name])} />}{error ? <p className="empty" role="alert">{error}</p> : <SwellShape shape={shape} points={points} />}<VoiceChoice disabled={busy} /></div>
      <Dock>
        <div className="reading"><span className={`big ${busy || wrong === undefined ? '' : wrong ? 'fix' : 'good'}`} role="status">{busy ? word(shape) : wrong === undefined ? '\u00a0' : wrong ?? 'Well shaped'}</span></div>
        <div className="transport"><span className="side" /><RoundButton icon={busy ? 'stop' : 'mic'} label={busy ? 'Stop' : 'Sing'} onClick={() => { if (busy) { stop(); return; } setWrong(undefined); void run(shape, setWrong); }} />{nav}</div>
      </Dock>
    </>
  );
}
