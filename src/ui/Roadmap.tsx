import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Progress } from '../db';
import { CONCEPTS, STAGES, type Concept, type ConceptId } from '../lessons/content';
import { About, Mark } from './Lessons';

const PICTURES: Record<ConceptId, ReactNode> = {
  staff: <path d="M3 6h18M3 9h18M3 12h18M3 15h18M3 18h18" />,
  seven: <path d="M3 19h.01M6 17h.01M9 15h.01M12 13h.01M15 11h.01M18 9h.01M21 7h.01" strokeWidth={3} />,
  beat: <path d="M9.5 3h5L19 21H5zM6.3 16h11.4M12 16l5.5-9.5" />,
  pitch: <path d="M8 3v7a4 4 0 0 0 8 0V3M12 14v7" />,
  breath: <path d="M3 8h9.5A2.5 2.5 0 1 0 10 5.5M3 12h15a2.8 2.8 0 1 1-2.8 2.8M3 16h7a2.5 2.5 0 1 1-2.5 2.5" />,
  letters: <path d="M2.5 18l4.5-12 4.5 12M4 14h6M14.5 6H18a3 3 0 0 1 0 6h-3.5zM14.5 12h4a3 3 0 0 1 0 6h-4z" />,
  scale: <path d="M7.5 3v18M16.5 3v18M7.5 6.5h9M7.5 10.5h9M7.5 14.5h9M7.5 18.5h9" />,
  eighths: <><path d="M9 17.5V6l10-2v11.5" /><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2" /><ellipse cx="16.5" cy="15.5" rx="2.5" ry="2" /></>,
  steps: <path d="M3 19h5v-5h5V9h5V4h3" />,
  leaps: <><path d="M5 17C6 8 15 4 18.5 7.5" strokeDasharray="1 3.2" /><ellipse cx="5" cy="19" rx="2.5" ry="2" /><ellipse cx="19" cy="9.5" rx="2.5" ry="2" /></>,
  dotted: <><path d="M12.5 17V4" /><ellipse cx="10" cy="17" rx="2.7" ry="2.2" /><path d="M17 16.5h.01" strokeWidth={3.5} /></>,
  metre: <path d="M12 4L3.5 19h17zM12 4h.01M3.5 19h.01M20.5 19h.01" />,
  phrasing: <path d="M3 15C7 6 17 6 21 15M6 19h.01M10 19h.01M14 19h.01M18 19h.01" />,
  dynamics: <path d="M21 5L3 12l18 7" />,
  tuning: <path d="M2 9c2.5-5 5-5 7.5 0s5 5 7.5 0 3.5-4 5-2M2 17c2.5-5 5-5 7.5 0s5 5 7.5 0 3.5-4 5-2" />,
  rounds: <path d="M20 11a8 8 0 0 0-14.5-3.5L3 10M3 5v5h5M4 13a8 8 0 0 0 14.5 3.5L21 14M21 19v-5h-5" />,
  thirds: <><path d="M14.5 18V4" /><ellipse cx="12" cy="18" rx="2.7" ry="2.2" /><ellipse cx="12" cy="11" rx="2.7" ry="2.2" /></>,
  bass: <><path d="M5 9a5 5 0 0 1 10 0c0 5-4 8.5-10 11" /><circle cx="6.5" cy="9.5" r="1" /><path d="M19 7.5h.01M19 12.5h.01" strokeWidth={3} /></>,
  own: <path d="M3 14h18M3 9c4 0 4-5 8-5s5 6 10 4M3 19h18" />,
  chords: <><path d="M16 19V4" /><ellipse cx="12.5" cy="19" rx="3" ry="2" /><ellipse cx="12.5" cy="13.5" rx="3" ry="2" /><ellipse cx="12.5" cy="8" rx="3" ry="2" /></>,
  cadences: <path d="M3 8c4-4 6-4 9 0s5 7 9 7M17 11v8M21 11v8" />,
  minor: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />,
  blend: <><circle cx="9" cy="10" r="5.5" /><circle cx="15" cy="10" r="5.5" /><circle cx="12" cy="15" r="5.5" /></>,
  any: <path d="M3 5h18M3 10h18M3 15h18M3 20h18M8 3.5v3M14 8.5v3M10 13.5v3M16 18.5v3" />,
  floor: <><path d="M3 7h18M3 11h18" opacity=".45" /><path d="M3 18h5v-3h4v3h5v-4h4" strokeWidth={2.2} /></>,
  leading: <><path d="M5 6c5 0 8 3 14 3M5 12h14M5 18c5 0 8-2 14-2" /><path d="M16.5 6.5L19 9l-2.5 2.5" /></>,
  texture: <><path d="M3 18h4v-3h5v-4h5V6h4" /><path d="M3 21h18" opacity=".45" /></>,
  drums: <><ellipse cx="12" cy="8.5" rx="8" ry="3.5" /><path d="M4 8.5v7c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5v-7M7 2l4 5M17 2l-4 5" /></>,
  record: <><path d="M5 4v16M12 4v16M19 4v16" opacity=".45" /><path d="M3 9h4M10 14h4M17 7h4" strokeWidth={3} /></>,
  sight: <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
};
type Way = { d: string; look: 'done' | 'far' | '' };

/** Every stop in order, joined by one winding road. The road is measured from the stops, so it fits any width. A stop opens its lesson: Learn first, then the Challenge until it is passed. */
export function Roadmap({ now, of }: { now?: Concept; of: (id: string) => Progress | undefined }) {
  const box = useRef<HTMLDivElement>(null), [road, setRoad] = useState<{ w: number; h: number; ways: Way[] }>({ w: 0, h: 0, ways: [] });
  const passed = CONCEPTS.filter((c) => of(c.id)?.passed).map((c) => c.id).join();
  useLayoutEffect(() => {
    const el = box.current!;
    const draw = () => {
      const b = el.getBoundingClientRect(), spots = [...el.querySelectorAll<HTMLElement>('[data-spot]')].map((s) => { const r = s.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, top: s.parentElement!.getBoundingClientRect().top - b.top, kind: s.dataset.spot }; });
      setRoad({ w: b.width, h: b.height, ways: spots.slice(1).map((to, i) => {
        // Down from one spot, across where the next begins, and down again.
        const from = spots[i], dx = to.x - from.x, side = Math.sign(dx), r = Math.min(Math.abs(dx) / 2, to.top - from.y, to.y - to.top, 46);
        return { d: `M${from.x} ${from.y}V${to.top - r}q0 ${r} ${side * r} ${r}H${to.x - side * r}q${side * r} 0 ${side * r} ${r}V${to.y}`, look: to.kind === 'far' ? 'far' : from.kind === 'done' ? 'done' : '' };
      }) });
    };
    draw(); const o = new ResizeObserver(draw); o.observe(el); return () => o.disconnect();
  }, [passed]);
  let count = 0;
  const side = () => (count++ % 2 ? 'right' : '');
  return (
    <div className="map" ref={box}>
      <svg width={road.w} height={road.h} aria-hidden="true">
        {['far', '', 'done'].map((look) => road.ways.filter((x) => x.look === look).map((x) => <path key={x.d} className={`way ${look}`} d={x.d} />))}
        {road.ways.map((x) => <path key={x.d} className="dash" d={x.d} />)}
      </svg>
      {STAGES.map(({ n, name }) => {
        const list = CONCEPTS.filter((c) => c.stage === n), done = list.filter((c) => of(c.id)?.passed).length;
        return (
          <section key={n} aria-labelledby={`stage-${n}`}>
            <div className="sign"><div data-spot={done === list.length ? 'done' : 'sign'}><h2 id={`stage-${n}`}>{n}. {name}</h2><span>{done} of {list.length} passed</span></div></div>
            <ol>
              {list.map((c, i) => {
                const p = of(c.id), here = c === now;
                return (
                  <li key={c.id} className={`${side()} ${p?.passed ? 'passed' : ''} ${here ? 'current' : ''}`} aria-current={here ? 'step' : undefined}>
                    <span className="medal" data-spot={p?.passed ? 'done' : 'stop'}>
                      <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PICTURES[c.id]}</svg><Mark n={i + 1} passed={p?.passed} />
                    </span>
                    <a className="node" href={`#/lessons/${c.id}/${p?.learned && !p.passed ? 'challenge' : 'learn'}`}><About c={c} p={p} /></a>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
