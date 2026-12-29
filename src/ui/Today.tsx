import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { CONCEPTS, conceptOf, currentLesson } from '../lessons/content';
import { barsOf } from '../music/bars';
import { builtIn, library, sightId, type Voice } from '../music/library';
import { PARTS, dayOf, sightLevel, standings, streak, weakest, weekOf, type Part } from '../practice';
import { useSettings } from '../settings';
import { PlaceTitle } from './places';
import { LEVEL, SKILL } from './Result';
import { Icon, RoundButton, go } from './kit';

interface Task { part: Part; name: string; about: string; path: string }

/** Today's practice, in lesson order, picked from how far each thing has come. */
async function load(today: string, voice: Voice, lesson: string) {
  const [days, scores, lessons, learned] = await Promise.all([db.days.toArray(), db.scores.orderBy('createdAt').toArray(), db.lessons.toArray(), db.learned.toArray()]);
  const row = (id: string) => lessons.find((l) => l.id === id);
  const open = currentLesson(lesson, new Set(lessons.filter((l) => l.passed).map((l) => l.id)));
  // With every concept passed, go back to whichever the weakest skill needs.
  const concept = open ?? conceptOf(weakest(scores) ?? CONCEPTS[Number(today.slice(8)) % CONCEPTS.length].id)!, learn = !!open && !row(open.id)?.learned;
  const known = (id: string) => learned.find((l) => l.id === id)?.bars ?? [];
  const left = (s: { id: string } & Parameters<typeof barsOf>[0]) => barsOf(s).find((b) => !known(s.id).includes(b.says));
  let song, bar;
  for (const l of [...learned].sort((a, b) => b.at - a.at)) { const s = builtIn(l.id, voice) ?? await db.songs.get(l.id); if (s && (bar = left(s))) { song = s; break; } }
  song ??= library(voice).find((s) => (bar = left(s)));
  const last = song ?? library(voice)[0];
  const tasks: Task[] = [
    { part: 'warmup', name: 'Warm-up', about: 'Five notes, up and down', path: '/warmup' },
    { part: 'lesson', name: 'Lesson', about: `${learn ? 'Learn' : 'Challenge'}: ${concept.name}`, path: `/lessons/${concept.id}/${learn ? 'learn' : 'challenge'}` },
    { part: 'read', name: 'Sight-singing', about: 'Four new bars', path: `/song/${sightId(today, sightLevel(scores, today))}/sing` },
    { part: 'song', name: 'Song', about: bar ? `${last.name}, bar ${bar.number}` : last.name, path: `/song/${last.id}${bar ? '/learn' : ''}` },
    { part: 'cooldown', name: 'Cool-down', about: 'Quiet falling hums', path: '/cooldown' },
  ];
  return { today, tasks, done: days.find((d) => d.day === today)?.done ?? [], days: new Set(days.filter((d) => d.done.length).map((d) => d.day)), skills: standings(scores).filter((s) => s.level) };
}

export function Today() {
  const { voice, lesson } = useSettings(), [today, setToday] = useState(() => dayOf());
  // Left open overnight, it turns to the new day.
  useEffect(() => { const look = () => setToday(dayOf()), t = setInterval(look, 30000); document.addEventListener('visibilitychange', look); return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); }; }, []);
  const data = useLiveQuery(() => load(today, voice, lesson), [today, voice, lesson]);
  if (!data) return null;
  const { tasks, done, days, skills } = data, next = tasks.find((t) => !done.includes(t.part)), row = streak(days, today);
  return (
    <>
      <div className="bar"><PlaceTitle at="today" /></div>
      <main className="halves">
        <section>
          <div className="row"><h2 className="grow">Practice</h2><span className="muted">{done.length} of {PARTS.length} done</span></div>
          <ol className="plan">
            {tasks.map((t, i) => { const did = done.includes(t.part); return (
              <li key={t.part}><a href={`#${t.path}`} aria-current={t === next ? 'step' : undefined}><span className={`mark ${did ? 'passed' : ''}`}>{did ? <Icon name="check" size={16} /> : i + 1}</span>
                <span className="about"><strong>{t.name}</strong><span className="muted">{t.about}</span></span>{did && <span className="for-readers">Done</span>}</a></li>
            ); })}
          </ol>
        </section>
        <section>
          <div className="row"><h2 className="grow">Progress</h2>{row > 0 && <span className="muted">{row === 1 ? '1 day' : `${row} days`} in a row</span>}</div>
          <ol className="week" aria-label="This week">{weekOf(today).map((d, i) => <li key={d} className={d === today ? 'today' : ''} aria-label={`${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}${days.has(d) ? ', practised' : ''}`}><span className={`mark ${days.has(d) ? 'passed' : ''}`}>{days.has(d) && <Icon name="check" size={16} />}</span><span aria-hidden="true">{'MTWTFSS'[i]}</span></li>)}</ol>
          {skills.length ? <ul className="skills one" aria-label="Skills">{skills.map((s) => (
            <li key={s.skill}><strong>{SKILL[s.skill]}</strong><span className={`level ${s.level}`}>{LEVEL[s.level!]}</span>
              <span className="takes" role="img" aria-label={`Last ${s.recent.length}: ${s.recent.map((l) => LEVEL[l]).join(', ')}`}>{s.recent.map((l, i) => <i key={i} className={l} />)}</span></li>
          ))}</ul> : <p className="muted">Sing from the staff to see your skills.</p>}
        </section>
      </main>
      <div className="dock captioned">{next ? <><RoundButton icon="play" label={`Start: ${next.name}`} onClick={() => go(next.path)} /><span aria-hidden="true">{next.name}</span></> : <span role="status">Done for today</span>}</div>
    </>
  );
}
