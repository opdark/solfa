import { useEffect, useRef, useState } from 'react';
import { Recorder, LONGEST, micProblem, type Live } from '../audio/recorder';
import { newId, transcribe } from '../audio/transcribe';
import { toWav } from '../audio/wav';
import { addSong, db } from '../db';
import { settings } from '../settings';
import { pitchOf } from '../music/theory';
import { Button, RoundButton, swap } from './kit';

type Phase = 'starting' | 'recording' | 'writing' | 'failed';

export function Record() {
  const [phase, setPhase] = useState<Phase>('starting');
  /** Fixed for the length of one recording. */
  const [pace] = useState(settings);
  const [live, setLive] = useState<Live>();
  const [error, setError] = useState('');
  const recorder = useRef<Recorder>(undefined), gone = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null), trace = useRef<{ t: number; m: number | null }[]>([]), loud = useRef(0);

  // Opening this screen is the act of recording: there is nothing to confirm first.
  useEffect(() => {
    gone.current = false;
    // Reached by a reload rather than the Record button, when browsers hold back sound.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) { swap('/songs'); return; }
    const wait = setTimeout(() => void start(), 0);
    return () => { gone.current = true; clearTimeout(wait); recorder.current?.cancel(); recorder.current = undefined; };
  }, []);

  const draw = () => {
    const c = canvas.current; if (!c) return;
    const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1;
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const points = trace.current, heard = points.filter((p) => p.m !== null).map((p) => p.m!).sort((a, b) => a - b);
    const middle = heard.length ? heard[heard.length >> 1] : 60, span = 16;
    const y = (m: number) => h / 2 - ((m - middle) / span) * h, end = points[points.length - 1]?.t ?? 0;
    g.strokeStyle = '#D7DEE6'; g.lineWidth = 1;
    for (let m = Math.ceil(middle - span / 2); m <= middle + span / 2; m++) if ([0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12)) { g.beginPath(); g.moveTo(0, y(m)); g.lineTo(w, y(m)); g.stroke(); }
    g.strokeStyle = '#0B6E69'; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
    let down = false;
    for (const p of points) { if (p.m === null) { down = false; continue; } const x = w * .92 - ((end - p.t) / 6) * w; if (down) g.lineTo(x, y(p.m)); else g.moveTo(x, y(p.m)); down = true; }
    g.stroke();
  };

  const start = async () => {
    setError(''); setPhase('starting'); trace.current = []; loud.current = 0; setLive(undefined);
    try {
      const r = await Recorder.start(pace.bpm, pace.beats, (l) => {
        if (l.frame && l.seconds > 0) { trace.current.push({ t: l.seconds, m: l.frame.midi }); trace.current = trace.current.slice(-420); loud.current = Math.max(loud.current * .995, l.frame.rms); }
        setLive(l); draw();
      }, () => void finish());
      if (gone.current) { r.cancel(); return; }
      recorder.current = r; setPhase('recording');
    } catch (e) { setError(micProblem(e)); setPhase('failed'); }
  };

  const finish = async () => {
    const r = recorder.current; if (!r) return;
    recorder.current = undefined; setPhase('writing');
    const take = r.stop();
    await new Promise((ok) => setTimeout(ok, 30));
    try {
      const result = transcribe(take.pcm, take.rate, pace.bpm, take.zero, pace.beats);
      if (!result.notes.length) { setError('No clear notes heard. Sing closer to the microphone.'); setPhase('failed'); return; }
      const id = newId(), recordingId = newId();
      await addSong({ id, name: `Tune ${(await db.songs.count()) + 1}`, createdAt: Date.now(), bpm: result.bpm, beats: pace.beats, key: result.key, tuning: result.tuning, notes: result.notes, recordingId },
        { id: recordingId, wav: toWav(take.pcm, take.rate), seconds: take.pcm.length / take.rate });
      if (!gone.current) swap(`/song/${id}`);
    } catch { setError('Couldn’t save. This device may be out of space.'); setPhase('failed'); }
  };

  const n = pace.beats, counting = !live || live.beat < 0, pulse = live ? ((Math.floor(live.beat) % n) + n) % n : -1;
  const time = Math.max(0, Math.floor(live?.seconds ?? 0)), left = LONGEST - time;
  const quiet = live && live.seconds > 2 && loud.current < .012;
  return (
    <>
      <main className="live">
        {phase === 'failed' ? <p className="empty" role="alert">{error}</p> : phase === 'writing' ? <p className="empty" role="status">Writing your notes…</p> : (
          <>
            <div className="trace"><canvas ref={canvas} aria-label="Your pitch" role="img" /><span className="count" aria-live="polite">{live && counting ? n + Math.floor(live.beat) + 1 : ''}</span></div>
            <div className="reading">
              <span className="now">{live?.frame?.midi && !counting ? pitchOf(Math.round(live.frame.midi), 0).letterName : ''}</span>
              <span className="dots" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={i === pulse ? 'on' : ''} />)}</span>
              <span className="clock">{Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')}</span>
              <span className="muted hint" role="status">{counting ? 'Sing after the clicks' : quiet ? 'Too quiet. Move closer.' : left <= 10 ? `${left} seconds left` : ''}</span>
            </div>
          </>
        )}
      </main>
      <div className="dock">
        <Button onClick={() => swap('/songs')}>Cancel</Button>
        {phase === 'failed' ? <RoundButton icon="redo" label="Try again" onClick={() => void start()} /> : <RoundButton icon="check" label="Done" disabled={phase !== 'recording' || counting} onClick={() => void finish()} />}
        <span className="side" />
      </div>
    </>
  );
}
