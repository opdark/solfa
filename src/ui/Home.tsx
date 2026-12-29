import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { CONCEPTS } from '../lessons/content';
import { library } from '../music/library';
import { PARTS, dayOf } from '../practice';
import { useSettings } from '../settings';
import { PLACES, type Place } from './places';
import { HomeArt } from './homeart';
import { Scene } from './Scene';

/** The entrance is for opening the app, not for every way back. */
let seen = false;

export function Home() {
  const { voice } = useSettings(), [fresh] = useState(!seen);
  const now = useLiveQuery(async () => {
    const [day, songs, lessons] = await Promise.all([db.days.get(dayOf()), db.songs.count(), db.lessons.toArray()]);
    const done = day?.done.length ?? 0;
    return { today: done === PARTS.length ? 'Done for today' : `${done} of ${PARTS.length} done`, songs: `${songs + library(voice).length} songs`, lessons: `${lessons.filter((l) => l.passed).length} of ${CONCEPTS.length} passed` };
  }, [voice]);
  // The phone's own status bar takes the colour of the picture under it.
  useEffect(() => { seen = true; const bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!, was = bar.content; bar.content = '#0B2529'; return () => { bar.content = was; }; }, []);
  return (
    <main className="landing">
      <header>
        <div><h1>Solfa</h1><p>Sing it. See it. Read it.</p></div>
        <Scene fresh={fresh} />
      </header>
      <nav aria-label="Main">
        {(Object.keys(PLACES) as Place[]).map((id) => (
          <a key={id} href={`#${PLACES[id][1]}`}>
            <HomeArt of={id} />
            <strong>{PLACES[id][0]}</strong><span className="muted">{now?.[id] ?? '\u00a0'}</span>
          </a>
        ))}
      </nav>
    </main>
  );
}
