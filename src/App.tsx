import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, latestTake, type Progress } from './db';
import { Songs } from './ui/Songs';
import { Record } from './ui/Record';
import { Check } from './ui/Check';
import { Play } from './ui/Play';
import { Sing } from './ui/Sing';
import { Result } from './ui/Result';
import { LearnSong } from './ui/LearnSong';
import { Today } from './ui/Today';
import { Warm } from './ui/Warm';
import { Home } from './ui/Home';
import { builtIn, isSight } from './music/library';
import { Lessons } from './ui/Lessons';
import { Learn } from './ui/Learn';
import { Challenge } from './ui/Challenge';
import { conceptOf, type Concept } from './lessons/content';
import { useSettings } from './settings';
import { Button, go } from './ui/kit';

function SongPage({ id, view }: { id: string; view?: string }) {
  const { voice } = useSettings(), ready = builtIn(id, voice);
  const data = useLiveQuery(async () => {
    const song = ready ?? await db.songs.get(id);
    return { song, recording: song?.recordingId ? await db.recordings.get(song.recordingId) : undefined, take: view === 'result' ? await latestTake(id) : undefined, view };
  }, [id, view, voice]);
  if (!data || data.view !== view) return null;
  if (!data.song) return <main className="missing"><h1>Song not found</h1><Button primary onClick={() => go('/songs')}>Songs</Button></main>;
  if (view === 'learn' && data.song.notes.length) return <LearnSong key={id} song={data.song} />;
  if (view === 'sing' || (isSight(id) && !data.take)) return <Sing key={id} song={data.song} />;
  if (data.take) return <Result key={data.take.id} take={data.take} />;
  return view === 'check' && !ready ? <Check key={id} song={data.song} recording={data.recording} /> : <Play key={id} song={data.song} recording={data.recording} ready={!!ready} />;
}

function LearnPage({ concept }: { concept: Concept }) {
  // Read once: the page being looked at is what gets saved.
  const [saved, setSaved] = useState<{ row?: Progress }>();
  useEffect(() => { void db.lessons.get(concept.id).then((row) => setSaved({ row })); }, []);
  return saved ? <Learn concept={concept} saved={saved.row} /> : null;
}

export function App() {
  const [path, setPath] = useState(() => location.hash.slice(1) || '/');
  useEffect(() => { const f = () => { setPath(location.hash.slice(1) || '/'); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const song = path.match(/^\/song\/([^/]+)(?:\/(check|learn|sing|result))?$/);
  const lesson = path.match(/^\/lessons\/([a-z]+)\/(learn|challenge)$/), concept = lesson && conceptOf(lesson[1]);
  if (path === '/record') return <Record />;
  if (path === '/today') return <Today />;
  if (path === '/warmup' || path === '/cooldown') return <Warm key={path} part={path === '/warmup' ? 'warmup' : 'cooldown'} />;
  if (concept) return lesson[2] === 'learn' ? <LearnPage key={concept.id} concept={concept} /> : <Challenge key={concept.id} concept={concept} />;
  if (path.startsWith('/lessons')) return <Lessons />;
  if (path === '/songs') return <Songs />;
  return song ? <SongPage id={song[1]} view={song[2]} /> : <Home />;
}
