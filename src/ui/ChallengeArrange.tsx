import { useEffect, useState } from 'react';
import { SCALE, SING_KEY } from '../lessons/content';
import type { Item } from '../lessons/judge';
import { BASS_TASKS, ORDER, PATTERNS, TEXTURES, balanceTrouble, bassTrouble, briefOf, chordsOf, nearest, singable, textureQuestions, weakQuestions, weakSong, weakness, type Chord4 } from '../music/arrange';
import { CHOIR_PIECES, choirSong } from '../music/choir';
import { mixDown } from '../audio/mixer';
import { newId } from '../audio/transcribe';
import { toWav } from '../audio/wav';
import { addSong } from '../db';
import { NonStop, usePlay } from './BarPlay';
import { useAnswers } from './ChallengeReader';
import { BassWriter, Grid, Layers, MixDesk, Planner, textureTones, useBeatTake, type Takes } from './arrangeparts';
import { Dock, Keys, NoteKeys, Problem, Steps, useDrill, type Run } from './lessonparts';
import { Button, RoundButton } from './kit';

const some = (n: number) => Math.floor(Math.random() * n), named = (c: string) => (c === 'La' ? 'La minor' : c);

export function WriteFloor({ onDone }: Run) {
  const [chords] = useState(() => chordsOf(some(BASS_TASKS)));
  return <><h2>Write a bass for these chords</h2><BassWriter chords={chords} right={(bass) => <span className="side"><Button primary disabled={bass.includes(null)} onClick={() => onDone(chords.map((c, i) => { const wrong = bassTrouble(chords, bass, i); return { label: `Bar ${i + 1}, ${named(c)}`, ok: !wrong, detail: wrong ?? 'Right' }; }))}>Done</Button></span>} /></>;
}

const POINT = new Set(['b']);
export function FixNotes({ onDone }: Run) {
  const [qs] = useState(() => weakQuestions()), [at, answer] = useAnswers(qs.length, onDone);
  return <><Steps of={qs.length} at={at} /><h2>Change the circled note</h2><FixOne key={at} w={qs[at]} onFix={(ok, why) => answer(`${named(qs[at].from)} to ${named(qs[at].to)}`, ok, why)} /></>;
}
function FixOne({ w, onFix }: { w: ReturnType<typeof weakQuestions>[0]; onFix: (ok: boolean, why: string) => void }) {
  const { view, on, play, pause } = usePlay(weakSong(w), 'ink', true, false, 'both', { selected: POINT });
  const pick = (i: number) => { const b = [...w.b] as Chord4; b[w.voice] = nearest(w.a[w.voice], SCALE[i].name); const why = weakness(w.a, b, w.to, w.voice); onFix(!why, why ?? ''); };
  return <><div className="stage">{view}</div><Dock><NoteKeys onPick={pick} /><div className="transport"><span className="side"><NonStop playing={!!on} start={() => play()} /></span><RoundButton icon={on ? 'pause' : 'play'} label={on ? 'Pause' : 'Play'} onClick={() => (on ? pause() : play())} /><span className="side" /></div></Dock></>;
}

export function PlanTextures({ onDone }: Run) {
  const drill = useDrill(), [qs] = useState(() => textureQuestions(CHOIR_PIECES)), [brief] = useState(() => briefOf()), [piece] = useState(() => some(CHOIR_PIECES)), [plan, setPlan] = useState([0, 0, 0]), [got, setGot] = useState<Item[]>([]), at = got.length, q = qs[at], of = qs.length + 1, play = () => drill.play(SING_KEY, textureTones(q));
  useEffect(() => { if (q) play(); else drill.stop(); }, [at]);
  if (!q) return <><Steps of={of} at={at} /><h2>{brief.say}</h2><Planner piece={piece} plan={plan} onPlan={setPlan} right={<span className="side"><Button primary onClick={() => onDone([...got, ...plan.map((t, i) => { const ok = brief.fits[i].includes(t); return { label: `Section ${i + 1}`, ok, detail: ok ? 'Right' : `${TEXTURES[t]}, not ${brief.fits[i].map((x) => TEXTURES[x].toLowerCase()).join(' or ')}` }; })])}>Done</Button></span>} /></>;
  return (
    <>
      <Steps of={of} at={at} /><h2>Which texture?</h2>
      <div className="stage"><div className="ear"><RoundButton icon="play" label="Hear it again" onClick={play} /></div></div>
      <Dock><Keys key={at} className="four" label="Textures" names={TEXTURES} onPick={(i) => setGot([...got, { label: TEXTURES[q.is], ok: i === q.is, detail: i === q.is ? 'Right' : `You said ${TEXTURES[i].toLowerCase()}` }])} /></Dock>
    </>
  );
}

export function KeepPattern({ onDone }: Run) {
  const [p] = useState(() => some(PATTERNS.length)), { at, say, start, stop, error } = useBeatTake(p, 16, onDone);
  if (error) return <Problem text={error} again={() => void start()} />;
  return (
    <>
      <div className="stage"><Grid pattern={p} now={at === null || at < 0 ? -1 : at % 8} /></div>
      <Dock><div className="reading">{say ? <span className="big" role="status">{say}</span> : <p className="muted center">Four clicks, then keep it going for 16 bars.</p>}</div><div className="transport"><span className="side" /><RoundButton icon={at === null ? 'mic' : 'stop'} label={at === null ? 'Start' : 'Stop'} onClick={() => (at === null ? void start() : stop())} /><span className="side" /></div></Dock>
    </>
  );
}

/** Four parts recorded one over another, balanced, and kept with the singer's own songs. */
export function FinishRecording({ onDone }: Run) {
  const [piece] = useState(() => some(CHOIR_PIECES)), [takes, setTakes] = useState<Takes>([]), [mixing, setMixing] = useState(false), [saving, setSaving] = useState(false), [levels, setLevels] = useState([5, 5, 5, 5]), ready = ORDER.every((p) => takes[p]);
  const finish = async () => {
    setSaving(true);
    const { others: _, ...tune } = choirSong(piece, 0), beat = 60 / tune.bpm, wrong = balanceTrouble(levels), items = [...ORDER.map((p) => takes[p]!.item), { label: 'Balance', ok: !wrong, detail: wrong ?? 'Tune, bass, then the middle' }];
    let note = 'Saved in Songs, under Recorded.';
    try {
      const { pcm, rate } = mixDown([0, 1, 2, 3].map((p) => takes[p]!.track), levels, 16 * beat + .3), recordingId = newId();
      await addSong({ ...tune, id: newId(), name: 'Four parts', createdAt: Date.now(), recordingId, notes: tune.notes.map((n) => ({ ...n, src: [n.start * beat, (n.start + n.len) * beat] as [number, number] })) }, { id: recordingId, wav: toWav(pcm, rate), seconds: pcm.length / rate });
    } catch { note = 'Couldn’t save. This device may be out of space.'; }
    onDone(items, note);
  };
  if (!mixing) return <><Steps of={5} at={ORDER.filter((p) => takes[p]).length} /><Layers piece={piece} parts={ORDER} takes={takes} onTakes={setTakes} right={<span className="side">{ready && <Button primary onClick={() => setMixing(true)}>Balance</Button>}</span>} /></>;
  return <><Steps of={5} at={4} /><h2>Balance the four parts</h2><MixDesk song={singable(piece, 0)} tracks={[0, 1, 2, 3].map((p) => takes[p]!.track)} levels={levels} onLevels={setLevels} right={<span className="side"><Button primary disabled={saving} onClick={() => void finish()}>Finish</Button></span>} /></>;
}
