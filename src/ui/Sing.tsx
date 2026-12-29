import { useEffect, useRef } from 'react';
import type { Song } from '../music/types';
import { assess } from '../audio/assess';
import { newId } from '../audio/transcribe';
import { toWav } from '../audio/wav';
import { saveTake } from '../db';
import { isSight } from '../music/library';
import { homePath } from './places';
import { useSinging } from './useSinging';
import { Staff, type StaffHandle } from './Staff';
import { IconButton, RoundButton, swap } from './kit';

export function Sing({ song }: { song: Song }) {
  // A tune nobody has heard is looked over first. Any other song starts at once.
  const sight = isSight(song.id), back = sight ? homePath() : `/song/${song.id}`, n = song.beats;
  const staff = useRef<StaffHandle>(null), bars = Math.ceil(Math.max(0, ...song.notes.map((x) => x.start + x.len)) / n);
  const { phase, error, fail, start, finish, counting, gone, lead, pulse, bar, tooQuiet } = useSinging(song, {
    onLive: (b) => staff.current?.follow(b),
    onTake: async (take) => {
      const report = assess(song, take.pcm, take.rate, take.zero);
      if (!report) { fail('No clear notes heard. Sing closer to the microphone.'); return; }
      try {
        await saveTake({ id: newId(), songId: song.id, createdAt: Date.now(), song, report, wav: toWav(take.pcm, take.rate) });
        if (!gone.current) swap(`/song/${song.id}/result`);
      } catch { fail('Couldn’t save. This device may be out of space.'); }
    },
  });
  useEffect(() => {
    if (sight) return;
    // After a reload browsers hold back sound until a tap.
    if (!song.notes.length || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) { swap(back); return; }
    const wait = setTimeout(() => void start(), 0); return () => clearTimeout(wait);
  }, []);

  return (
    <>
      <div className="bar"><IconButton icon="back" label={sight ? 'Back' : 'Back to the song'} onClick={() => swap(back)} /><h1 className="grow">{song.name}</h1></div>
      <main>{phase === 'failed' ? <p className="empty" role="alert">{error}</p> : phase === 'marking' ? <p className="empty" role="status">Checking your notes…</p> : <Staff ref={staff} song={song} look="ink" plain />}</main>
      <div className="dock panel">
        {phase === 'ready' && sight && <p className="muted center">Read it through, then sing.</p>}
        {(phase === 'starting' || phase === 'singing') && (
          <div className="reading">
            <span className="big">{lead ?? `Bar ${Math.min(bars, bar)} of ${bars}`}</span>
            <span className="dots" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className={i === pulse ? 'on' : ''} />)}</span>
            <span className="muted hint" role="status">{counting ? 'Sing after the clicks' : tooQuiet ? 'Too quiet. Move closer.' : ''}</span>
          </div>
        )}
        <div className="transport"><span className="side" />
          {phase === 'failed' ? <RoundButton icon="redo" label="Try again" onClick={() => void start()} /> : phase === 'ready' ? <RoundButton icon="mic" label="Sing" onClick={() => void start()} /> : <RoundButton icon="check" label="Done" disabled={phase !== 'singing' || counting} onClick={() => void finish()} />}
          <span className="side" /></div>
      </div>
    </>
  );
}
