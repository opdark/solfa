import { useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Progress } from '../db';
import { CONCEPTS, STAGES, currentLesson, type Concept } from '../lessons/content';
import { remember, useSettings } from '../settings';
import { Button, Icon } from './kit';
import { Roadmap } from './Roadmap';
import { PlaceTitle } from './places';

export const Mark = ({ n, passed }: { n: number; passed?: boolean }) => <span className={`mark ${passed ? 'passed' : ''}`} role="img" aria-label={passed ? 'Passed' : 'Not passed'}>{passed ? <Icon name="check" size={18} /> : n}</span>;
export const About = ({ c, p }: { c: Concept; p?: Progress }) => <span className="about"><strong>{c.name}</strong><span className="muted">{c.task}{p?.of ? `. Best ${p.best} of ${p.of}` : ''}</span></span>;
/** Learn and Challenge. On the current lesson, the one to do next is the main button. */
export const Doors = ({ c, p, now }: { c: Concept; p?: Progress; now: boolean }) => (
  <div className="doors">
    <a className={`btn ${now && !p?.learned ? 'primary' : 'listen'}`} href={`#/lessons/${c.id}/learn`} aria-label={`Learn: ${c.name}`}>Learn</a>
    <a className={`btn ${now && p?.learned ? 'primary' : ''}`} href={`#/lessons/${c.id}/challenge`} aria-label={`Challenge: ${c.name}`}>Challenge</a>
  </div>
);

export function Lessons() {
  const { lesson, lessons: view } = useSettings(), rows = useLiveQuery(() => db.lessons.toArray());
  const main = useRef<HTMLElement>(null);
  const ready = !!rows;
  // Start at the current lesson, wherever it is on the way.
  useEffect(() => { main.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }, [ready, view]);
  if (!rows) return null;
  const of = (id: string) => rows.find((r) => r.id === id), now = currentLesson(lesson, new Set(rows.filter((r) => r.passed).map((r) => r.id)));
  return (
    <>
      <div className="bar"><PlaceTitle at="lessons" /><Button icon={view === 'map' ? 'list' : 'map'} className="slim" onClick={() => remember('lessons', view === 'map' ? 'list' : 'map')}>{view === 'map' ? 'List' : 'Roadmap'}</Button></div>
      <main ref={main}>
        {view === 'map' ? <Roadmap now={now} of={of} /> : STAGES.map(({ n, name }) => {
          const list = CONCEPTS.filter((c) => c.stage === n);
          return (
            <section key={n} aria-labelledby={`stage-${n}`}>
              <div className="row phase"><h2 id={`stage-${n}`} className="grow">{n}. {name}</h2><span className="muted">{list.filter((c) => of(c.id)?.passed).length} of {list.length} passed</span></div>
              <ol className="concepts">
                {list.map((c, i) => { const p = of(c.id); return <li key={c.id} className={c === now ? 'current' : ''} aria-current={c === now ? 'step' : undefined}><Mark n={i + 1} passed={p?.passed} /><About c={c} p={p} /><Doors c={c} p={p} now={c === now} /></li>; })}
              </ol>
            </section>
          );
        })}
      </main>
    </>
  );
}
