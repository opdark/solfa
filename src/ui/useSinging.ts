import { useEffect, useRef, useState } from 'react';
import type { Song } from '../music/types';
import { Recorder, micProblem, type Live, type Take } from '../audio/recorder';
import type { Track } from '../audio/mixer';
import { doFor } from '../music/bars';
import { pitchOf } from '../music/theory';

/** Do, a bar of clicks, then the singer. Ends by itself once the last beat has passed and the voice has stopped. */
export function useSinging(song: Song, { home = doFor(song), backing, onLive, onTake }: { /** Parts recorded earlier. */ backing?: () => Track[]; home?: number; onLive?: (beat: number) => void; onTake: (take: Take) => void | Promise<void> }) {
  const [phase, setPhase] = useState<'ready' | 'starting' | 'singing' | 'marking' | 'failed'>('ready');
  const [live, setLive] = useState<Live>(), [error, setError] = useState('');
  const recorder = useRef<Recorder>(undefined), gone = useRef(false), voiced = useRef(0), loud = useRef(0);
  const total = Math.max(0, ...[...song.notes, ...(song.others ?? []).flatMap((o) => o.notes)].map((x) => x.start + x.len)), n = song.beats, first = Math.min(...song.notes.map((x) => x.start));
  useEffect(() => { gone.current = false; return () => { gone.current = true; recorder.current?.cancel(); recorder.current = undefined; }; }, []);

  const fail = (text: string) => { if (!gone.current) { setError(text); setPhase('failed'); } };
  const start = async () => {
    setError(''); setPhase('starting'); setLive(undefined); voiced.current = 0; loud.current = 0;
    try {
      const longest = ((total * 1.25 + 4) * 60) / song.bpm;
      const r = await Recorder.start(song.bpm, n, (l) => {
        if (l.frame?.midi && l.frame.rms > 0.004) voiced.current = l.beat;
        if (l.frame && l.beat > first) loud.current = Math.max(loud.current, l.frame.rms);
        setLive(l); onLive?.(l.beat);
        if (l.beat > total + 0.5 && l.beat - voiced.current > 1) void finish();
      }, () => void finish(), { first: home, longest, song, backing: backing?.() });
      if (gone.current) { r.cancel(); return; }
      recorder.current = r; setPhase('singing');
    } catch (e) { fail(micProblem(e)); }
  };
  const finish = async () => {
    const r = recorder.current; if (!r) return;
    recorder.current = undefined; setPhase('marking');
    const take = r.stop();
    await new Promise((ok) => setTimeout(ok, 30));
    await onTake(take);
  };
  const beat = live?.beat ?? -Infinity, counting = beat < 0, giving = beat < -n, wait = first - beat;
  return {
    phase, setPhase, error, fail, start, finish, counting, gone,
    /** What to show in large type before the first note. */
    lead: phase === 'starting' || giving ? pitchOf(home, song.key).name : counting ? String(n + Math.floor(beat) + 1) : first < n || wait <= 0 ? null : wait > n ? 'Wait' : String(n - Math.ceil(wait) + 1),
    pulse: giving ? -1 : ((Math.floor(beat) % n) + n) % n, bar: Math.floor(beat / n) + 1,
    tooQuiet: beat > first + n && loud.current < .012,
  };
}
