import { forwardRef, memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Note, Song } from '../music/types';
import { countsOf, octaveShift, sounded, pitchOf, signatureByLetter, signatureOf, type Pitch, type Syllable } from '../music/theory';
import { writeOut, type Glyph } from '../music/layout';

export type Look = 'color' | 'shape' | 'ink';
export type Marks = ReadonlyMap<string, 'wrong' | 'off'>;
export interface StaffHandle { setBeat(beat: number | null): void; /** Keeps the current line of music in view without pointing at the beat. */ follow(beat: number): void; /** The half beat under a point on the screen. */ beatAt(x: number, y: number): number | null }

const INK = '#152033', MUTED = '#55617A', WARN = '#8A4B00', WRONG = '#A3281E';
export const COLOR: Record<Syllable, string> = { do: '#B3392F', re: '#AD5A12', mi: '#C9960C', fa: '#35734A', sol: '#1F7397', la: '#45549E', ti: '#7E4A83' };
const f = (n: number) => Math.round(n * 10) / 10;

export function Shape({ s, x, y, r, fill, stroke = 'none', sw = 0 }: { s: Syllable; x: number; y: number; r: number; fill: string; stroke?: string; sw?: number }) {
  const a = r * 1.12, common = { fill, stroke, strokeWidth: f(sw), strokeLinejoin: 'round' as const };
  const d = (v: string) => <path d={v} {...common} />;
  switch (s) {
    case 'do': return d(`M${f(x)} ${f(y - r)}L${f(x + a)} ${f(y + r * .85)}L${f(x - a)} ${f(y + r * .85)}Z`);
    case 're': return d(`M${f(x - a)} ${f(y - r * .7)}L${f(x + a)} ${f(y - r * .7)}A${f(a)} ${f(r * 1.6)} 0 0 1 ${f(x - a)} ${f(y - r * .7)}Z`);
    case 'mi': return d(`M${f(x)} ${f(y - r * 1.05)}L${f(x + a * 1.05)} ${f(y)}L${f(x)} ${f(y + r * 1.05)}L${f(x - a * 1.05)} ${f(y)}Z`);
    case 'fa': return d(`M${f(x - a)} ${f(y - r * .9)}L${f(x + a)} ${f(y - r * .9)}L${f(x + a)} ${f(y + r * .9)}Z`);
    case 'sol': return <ellipse cx={f(x)} cy={f(y)} rx={f(a)} ry={f(r * .95)} {...common} />;
    case 'la': return <rect x={f(x - r)} y={f(y - r * .85)} width={f(2 * r)} height={f(1.7 * r)} {...common} />;
    case 'ti': return d(`M${f(x - a * .9)} ${f(y - r * .25)}A${f(a * .9)} ${f(r * .75)} 0 0 1 ${f(x + a * .9)} ${f(y - r * .25)}L${f(x)} ${f(y + r)}Z`);
  }
}

const ACCIDENTAL: Record<number, string> = { [-2]: '\u{1D12B}', [-1]: '♭', 0: '♮', 1: '♯', 2: '\u{1D12A}' };
const REST: Record<number, string> = { 4: '\u{1D13B}', 2: '\u{1D13C}', 1: '\u{1D13D}', 0.5: '\u{1D13E}' };
const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4], FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1];

interface Placed { g: Glyph; x: number; p?: Pitch; step: number; sign?: number; /** The rest of a chord. */ more: { p: Pitch; step: number }[] }

interface Geometry { w: number; g: number; lead: number; barW: number; pad: number; beatW: number; from: number; count: number }

interface SystemProps { song: Song; bars: Glyph[][]; geo: Geometry; look: Look; shift: number; first: boolean; last: boolean; selected?: ReadonlySet<string>; onPick?: (id: string) => void; marks?: Marks; plain?: boolean; /** The part sung by somebody else. */ theirs?: boolean; /** Several parts under each other sit closer. */ tight?: boolean }

/** Bars of rest, so that two parts end together. */
const fillUp = (bars: Glyph[][], to: number, beats: number): Glyph[][] => [...bars, ...Array.from({ length: Math.max(0, to - bars.length) }, (_, i) => (beats === 4 ? [[0, 4]] : [[0, 2], [2, 1]]).map(([at, len]) => ({ start: (bars.length + i) * beats + at, len, tieIn: false, tieOut: false })))];

const System = memo(function System({ song, bars, geo, look, shift, first, last, selected, onPick, marks, plain, theirs, tight }: SystemProps) {
  const { w, g, lead, barW, pad, beatW, from } = geo;
  const font = 'Noto Music';
  const signature = signatureByLetter(song.key), sharps = signatureOf(song.key);
  const placed: Placed[][] = bars.map((bar, i) => {
    const state = new Map<number, number>();
    return bar.map((gl) => {
      const x = lead + i * barW + pad + (gl.start - (from + i) * song.beats) * beatW;
      if (!gl.note) return { g: gl, x, step: 4, more: [] };
      const place = (midi: number) => { const p = pitchOf(midi, song.key); return { p, step: p.step + shift * 7 + (song.bass ? 12 : 0) }; }, { p, step } = place(gl.note.midi), more = (gl.note.with ?? []).map(place);
      // An accidental lasts until the bar line, and has to be cancelled when it no longer applies.
      const current = state.get(step) ?? signature[p.letter];
      const sign = !gl.tieIn && p.accidental !== current ? p.accidental : undefined;
      if (!gl.tieIn) state.set(step, p.accidental);
      return { g: gl, x, p, step, sign, more };
    });
  });
  const steps = placed.flat().filter((q) => q.p).flatMap((q) => [q.step, ...q.more.map((m) => m.step)]);
  const high = Math.max(8, ...steps), low = Math.min(0, ...steps);
  const arch = song.phrases ? g * 1.8 : song.chords ? Math.max(16, g * 1.7) : 0, top = g * (tight ? 1.2 : 2.2) + arch + ((high - 8) * g) / 2, bottom = top + 4 * g;
  const lowest = bottom + (-low * g) / 2;
  const signs = song.loudness ? g * 2.4 : 0, signY = Math.max(lowest, bottom + g * 1.2) + g * 1.5;
  const ribbonY = lowest + g * 2.1 + signs, ribbonH = Math.max(20, g * 1.3), h = plain ? lowest + g * (tight ? 1 : 1.6) + signs : ribbonY + ribbonH + Math.max(17, g);
  const y = (step: number) => bottom - (step * g) / 2;
  const doubt = (n: Note) => (marks ? marks.has(n.id) : !!n.unsure);
  const out: React.ReactNode[] = [], counts = countsOf(song), beatX = (b: number) => { const i = Math.min(bars.length - 1, Math.floor(b / song.beats) - from); return lead + i * barW + pad + (b - (from + i) * song.beats) * beatW; };
  const begins = from * song.beats, ends = (from + bars.length) * song.beats, inside = (a: number, b: number) => a < ends && b > begins;
  // A phrase that runs on to the next line is drawn in two parts.
  song.phrases?.filter(([a, b]) => inside(a, b)).forEach(([a, b], i) => {
    const own = placed.flat().filter((q) => q.p && q.g.start >= a && q.g.start < b), x1 = own[0].x + g * .5, x2 = Math.max(own[own.length - 1].x + g * .9, x1 + g), ty = top - ((high - 8) * g) / 2 - g * 1.5;
    out.push(<path key={`ph${i}`} d={`M${f(x1)} ${f(ty)}C${f(x1 + (x2 - x1) * .25)} ${f(ty - g * 1.5)} ${f(x1 + (x2 - x1) * .75)} ${f(ty - g * 1.5)} ${f(x2)} ${f(ty)}`} fill="none" stroke="#0B6E69" strokeWidth={f(Math.max(2, g * .16))} strokeLinecap="round" />);
    if (b <= ends) out.push(<path key={`br${i}`} d={`M${f(x2 + g * .9)} ${f(top - g * 1.1)}q${f(g * .5)} ${f(g * .5)} ${f(-g * .15)} ${f(g * 1.1)}`} fill="none" stroke="#0B6E69" strokeWidth={f(g * .28)} strokeLinecap="round" />);
  });
  song.chords?.filter((c) => inside(c.at, c.at + .1)).forEach((c) => out.push(<text key={`ch${c.at}`} x={f(beatX(c.at) + Math.max(12, g))} y={f(Math.max(14, g * 1.3))} fontSize={f(Math.max(14, g * 1.35))} fontWeight={650} fill="#0B6E69">{c.name}</text>));
  song.loudness?.filter((l) => inside(l.at, l.to ?? l.at + .1)).forEach((l, i) => {
    if (l.to === undefined) { out.push(<text key={`ld${i}`} x={f(beatX(l.at) + g * .66)} y={f(signY + g * .5)} textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontWeight={700} fontSize={f(g * 2)} fill={INK}>{l.sign}</text>); return; }
    const x1 = beatX(Math.max(begins, l.at)) + g * .3, x2 = l.to >= ends ? lead + bars.length * barW - g * .6 : beatX(l.to), [near, far] = l.sign === '<' ? [x1, x2] : [x2, x1];
    out.push(<path key={`ld${i}`} d={`M${f(far)} ${f(signY - g * .65)}L${f(near)} ${f(signY)}L${f(far)} ${f(signY + g * .65)}`} fill="none" stroke={INK} strokeWidth={f(Math.max(1.5, g * .13))} strokeLinecap="round" strokeLinejoin="round" />);
  });

  placed.forEach((bar, i) => {
    const x0 = lead + i * barW + pad, xe = lead + (i + 1) * barW, isEnd = last && i === bars.length - 1;
    out.push(<line key={`b${i}`} x1={f(isEnd ? xe - 2 : xe)} x2={f(isEnd ? xe - 2 : xe)} y1={f(top)} y2={f(bottom)} stroke={INK} strokeWidth={f(isEnd ? g * .35 : Math.max(1.2, g * .1))} />);
    if (!plain) for (let q = 0; q < counts.per; q++) out.push(<text key={`n${i}-${q}`} x={f(x0 + q * counts.step * beatW + g * .66)} y={f(h - 3)} textAnchor="middle" fontSize={f(Math.max(12, g * .68))} fontWeight={500} fill={MUTED}>{q + 1}</text>);
    // Eighth notes inside one beat share a beam. In six-eight, one beat holds three.
    const beams: Placed[][] = [];
    const group = (q?: Placed) => (q?.g.note && q.g.len === .5 ? Math.floor((q.g.start % song.beats) / (song.six ? 1.5 : 1)) : -1);
    for (let k = 0; k < bar.length;) { let e = k + 1; while (e < bar.length && group(bar[k]) >= 0 && group(bar[e]) === group(bar[k])) e++; if (e - k > 1) beams.push(bar.slice(k, e)); k = e; }
    const beamOf = (q: Placed) => beams.find((b) => b.includes(q));
    bar.forEach((q, k) => {
      const key = `g${i}-${k}`, { g: gl, x, p, step } = q, len = gl.len, xc = x + g * .66;
      if (!p || !gl.note) {
        const hangs = len === 4 ? top + g : len === 2 ? top + 2 * g : 0;
        out.push(hangs
          ? <rect key={key} x={f(len === 4 ? x + (song.beats * beatW) / 2 - g : x + g * .2)} y={f(len === 4 ? hangs : hangs - g * .5)} width={f(g * 1.3)} height={f(g * .5)} fill={INK} />
          : <text key={key} x={f(x)} y={f(bottom)} fontFamily={font} fontSize={f(g * 4)} fill={INK}>{REST[len]}</text>);
        if (!plain) out.push(<rect key={key + 'r'} x={f(x + .75)} y={f(ribbonY)} width={f(Math.max(2, len * beatW - 3))} height={f(ribbonH)} rx={3} fill="none" stroke="#8E99AB" strokeDasharray="4 3" />);
        return;
      }
      const s = p.syllable, cy = y(step), all = [step, ...q.more.map((m) => m.step)], least = Math.min(...all), most = Math.max(...all), hollow = len >= 2, tint = look === 'color' ? COLOR[s] : INK, r = g * .56;
      const id = gl.note.id, isPicked = !!selected?.has(id);
      const group: React.ReactNode[] = [];
      const wrong = marks?.get(id) === 'wrong', marked = !plain && doubt(gl.note);
      if (isPicked || marked) group.push(<circle key="c" cx={f(xc)} cy={f(cy)} r={f(g * 1.25)} fill={marked && marks ? (wrong ? '#FBE9E7' : '#FBF0E2') : isPicked ? '#E4F0EF' : '#FBF0E2'} stroke={isPicked ? '#0B6E69' : wrong ? WRONG : WARN} strokeWidth={2} strokeDasharray={isPicked || wrong ? undefined : '3 2'} />);
      for (let l = -2; l >= least; l -= 2) group.push(<line key={'l' + l} x1={f(xc - g * 1.1)} x2={f(xc + g * 1.1)} y1={f(y(l))} y2={f(y(l))} stroke={INK} strokeOpacity={.6} strokeWidth={f(Math.max(1, g * .08))} />);
      for (let l = 10; l <= most; l += 2) group.push(<line key={'l' + l} x1={f(xc - g * 1.1)} x2={f(xc + g * 1.1)} y1={f(y(l))} y2={f(y(l))} stroke={INK} strokeOpacity={.6} strokeWidth={f(Math.max(1, g * .08))} />);
      if (q.sign !== undefined) group.push(<text key="a" x={f(xc - g * .85)} y={f(cy + g * .5)} textAnchor="end" fontFamily="Noto Music, 'Segoe UI Symbol', sans-serif" fontSize={f(g * 1.7)} fill={INK}>{ACCIDENTAL[q.sign]}</text>);
      if (len < 4) {
        const beam = beamOf(q);
        const up = beam ? beam.reduce((a, b) => a + b.step, 0) / beam.length < 4 : least + most < 8;
        const sx = xc + (up ? g * .58 : -g * .58);
        const edge = beam ? (up ? Math.min(...beam.map((b) => y(b.step))) - g * 3 : Math.max(...beam.map((b) => y(b.step))) + g * 3) : up ? y(most) - g * 3.3 : y(least) + g * 3.1;
        const nudge = look === 'ink' ? 0 : s === 'do' && up ? g * .42 : s === 'fa' && !up ? -g * .46 : 0;
        group.push(<line key="s" x1={f(sx)} x2={f(sx)} y1={f((up ? y(least) : y(most)) + nudge)} y2={f(edge)} stroke={INK} strokeWidth={f(Math.max(1.3, g * .11))} />);
        if (beam && beam[0] === q) { const x2 = beam[beam.length - 1].x + g * .66 + (up ? g * .58 : -g * .58); group.push(<rect key="bm" x={f(sx - g * .05)} y={f(up ? edge : edge - g * .45)} width={f(x2 - sx + g * .1)} height={f(g * .45)} fill={INK} />); }
        else if (len === .5 && !beam) { const v = up ? 1 : -1; group.push(<path key="fl" d={`M${f(sx)} ${f(edge)}c${f(g * .1)} ${f(v * g * .7)} ${f(g * 1.1)} ${f(v * g * .9)} ${f(g * .6)} ${f(v * g * 2)}`} fill="none" stroke={INK} strokeWidth={f(g * .2)} strokeLinecap="round" />); }
      }
      if (look === 'ink') group.push(<ellipse key="h" cx={f(xc)} cy={f(cy)} rx={f(g * (hollow ? .6 : .66))} ry={f(g * (hollow ? .4 : .47))} transform={`rotate(-20 ${f(xc)} ${f(cy)})`} fill={hollow ? '#fff' : INK} stroke={hollow ? INK : 'none'} strokeWidth={f(g * .17)} />);
      else group.push(<Shape key="h" s={s} x={xc} y={cy} r={hollow ? r * .92 : r} fill={hollow ? '#fff' : tint} stroke={hollow ? tint : 'none'} sw={hollow ? g * .2 : 0} />);
      q.more.forEach((m, n) => {
        const my = y(m.step), ms = m.p.syllable, mt = look === 'color' ? COLOR[ms] : INK;
        group.push(look === 'ink'
          ? <ellipse key={`m${n}`} cx={f(xc)} cy={f(my)} rx={f(g * (hollow ? .6 : .66))} ry={f(g * (hollow ? .4 : .47))} transform={`rotate(-20 ${f(xc)} ${f(my)})`} fill={hollow ? '#fff' : INK} stroke={hollow ? INK : 'none'} strokeWidth={f(g * .17)} />
          : <Shape key={`m${n}`} s={ms} x={xc} y={my} r={hollow ? r * .92 : r} fill={hollow ? '#fff' : mt} stroke={hollow ? mt : 'none'} sw={hollow ? g * .2 : 0} />);
      });
      if (len === 1.5 || len === 3) group.push(<circle key="d" cx={f(xc + g * 1.15)} cy={f(step % 2 === 0 ? cy - g * .5 : cy)} r={f(g * .17)} fill={INK} />);
      if (gl.tieOut || gl.tieIn) {
        const v = step < 4 ? 1 : -1, ty = cy + v * g * .75;
        if (gl.tieOut) { const nextX = bar[k + 1]?.x ?? xe + pad * .6; group.push(<path key="to" d={`M${f(xc + g * .4)} ${f(ty)}Q${f((xc + nextX + g * .3) / 2)} ${f(ty + v * g * .8)} ${f(Math.min(w - 3, nextX + g * .3))} ${f(ty)}`} fill="none" stroke={INK} strokeWidth={f(g * .13)} />); }
        if (gl.tieIn && k === 0 && i === 0) group.push(<path key="ti" d={`M${f(xc - g * 2)} ${f(ty)}Q${f(xc - g * 1.2)} ${f(ty + v * g * .6)} ${f(xc - g * .4)} ${f(ty)}`} fill="none" stroke={INK} strokeWidth={f(g * .13)} />);
      }
      const bw = len * beatW - 2.5, size = bw < 34 ? Math.min(Math.max(12, g * .8), (bw - 1) / (p.name.length * .62)) : Math.max(13, g * .8);
      const fill = look === 'color' ? COLOR[s] : look === 'ink' ? '#fff' : '#E3E8EE', text = look === 'color' && s !== 'mi' ? '#fff' : INK;
      if (!plain) group.push(<rect key="rb" x={f(x)} y={f(ribbonY)} width={f(bw)} height={f(ribbonH)} rx={3} fill={fill} stroke={isPicked ? '#0B6E69' : look === 'ink' ? '#8E99AB' : 'none'} strokeWidth={isPicked ? 3 : 1.2} />);
      if (!plain && !gl.tieIn) group.push(<text key="rt" x={f(x + bw / 2)} y={f(ribbonY + ribbonH / 2 + size * .35)} textAnchor="middle" fontSize={f(size)} fontWeight={600} fill={text}>{p.name}</text>);
      if (onPick) group.push(<rect key="hit" x={f(x)} y={0} width={f(len * beatW)} height={f(h)} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => onPick(id)} data-note={id} />);
      out.push(<g key={key}>{group}</g>);
    });
  });

  const names = placed.flat().filter((q) => q.p && !q.g.tieIn).map((q) => [q.p!, ...q.more.map((m) => m.p)].map((p) => p.name).join('+')).join(' ');
  const keyX = g * 3.4, eight = shift === 0 ? '' : Math.abs(shift) === 1 ? '8' : '15';
  return (
    <svg viewBox={`0 0 ${w} ${f(h)}`} width={w} height={f(h)} role="img" data-lengths={placed.flat().filter((q) => q.p && !q.g.tieIn).map((q) => q.g.note!.len).join(' ')} aria-label={`${theirs ? 'Other part' : 'Staff'}, bars ${from + 1} to ${from + bars.length}: ${names || 'rest'}`} style={{ display: 'block', overflow: tight ? 'visible' : undefined }}>
      {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={0} x2={w} y1={f(top + i * g)} y2={f(top + i * g)} stroke={INK} strokeOpacity={.5} strokeWidth={f(Math.max(.9, g * .07))} />)}
      <text x={f(g * .25)} y={f(bottom)} fontFamily={font} fontSize={f(g * 4)} fill={INK}>{song.bass ? '\u{1D122}' : '\u{1D11E}'}</text>
      {eight && <text x={f(g * 1.5)} y={f(shift > 0 ? bottom + g * 2.55 : top - g * 1.25)} textAnchor="middle" fontSize={f(g * 1.1)} fontWeight={700} fill={INK}>{eight}</text>}
      {(sharps > 0 ? SHARP_STEPS : FLAT_STEPS).slice(0, Math.abs(sharps)).map((st, i) => <text key={i} x={f(keyX + i * g * .95)} y={f(y(st - (song.bass ? 2 : 0)) + g * .7)} fontFamily="Noto Music, 'Segoe UI Symbol', sans-serif" fontSize={f(g * 2.5)} fill={INK}>{sharps > 0 ? '♯' : '♭'}</text>)}
      {first && (song.six ? [6, 8] : [song.beats, 4]).map((n, i) => <text key={i} x={f(lead - g * 1.4)} y={f(top + g * (1.86 + 2 * i))} textAnchor="middle" fontSize={f(g * 2.5)} fontWeight={700} fill={INK}>{n}</text>)}
      {out}
    </svg>
  );
});

interface Props { song: Song; look?: Look; selected?: ReadonlySet<string>; onPick?: (id: string) => void; marks?: Marks; /** Notes only: no names, no beat numbers. */ plain?: boolean; /** Spread a short example over the whole width. */ fill?: boolean; maxBars?: number }

export const Staff = forwardRef<StaffHandle, Props>(function Staff({ song, look = 'color', selected, onPick, marks, plain, fill, maxBars }, ref) {
  const box = useRef<HTMLDivElement>(null), lines = useRef<(HTMLDivElement | null)[]>([]);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!; setW(el.clientWidth);
    const o = new ResizeObserver(() => setW(el.clientWidth)); o.observe(el);
    return () => o.disconnect();
  }, []);
  // A narrow screen has room for one other part. With more than that it shows only the singer's own.
  const drawn = useMemo(() => (song.others ?? []).filter((o) => !o.unseen), [song.others]), many = drawn.length > 1, choir = many && w >= 900, tight = !!drawn.length && (!many || choir);
  const others = useMemo((): Song[] => (many && !choir ? [] : drawn.map((o) => ({ ...song, notes: o.notes, bass: o.bass, others: undefined, phrases: undefined, loudness: undefined, chords: undefined }))), [song, drawn, many, choir]);
  const bars = useMemo(() => { const own = writeOut(song), all = fillUp(own, Math.max(song.bars ?? 0, ...(song.others ?? []).map((o) => writeOut({ ...song, notes: o.notes }).length)), song.beats); return maxBars ? all.slice(0, maxBars) : all; }, [song.notes, song.beats, song.six, song.others, song.bars, maxBars]);
  const over = useMemo(() => others.map((o) => ({ bars: fillUp(writeOut(o), bars.length, song.beats), shift: o.bass ? 0 : octaveShift(sounded(o.notes), song.key) })), [others, bars]);
  const shift = useMemo(() => (song.bass || drawn.some((o) => o.plain) ? 0 : octaveShift(sounded(song.notes), song.key)), [song.notes, song.key, song.bass, drawn]);
  const systems = useMemo(() => {
    if (!w) return [];
    const fits = w >= 900 ? 4 : w >= 560 && bars.length !== 4 ? 3 : 2, per = fill ? Math.min(fits, bars.length) : fits, g = choir ? 9.5 : w >= 900 ? Math.min(18, w / 64) : w >= 560 ? (tight ? 11 : 13) : tight ? 8.8 : 9.6;
    const out: { geo: Geometry; bars: Glyph[][] }[] = [];
    for (let i = 0; i < bars.length; i += per) {
      const own = bars.slice(i, i + per), lead = g * (3.6 + Math.abs(signatureOf(song.key)) * .95 + (i === 0 ? 2.5 : .3)), barW = (w - lead - 2) / per, pad = g;
      out.push({ bars: own, geo: { w: lead + barW * own.length + 2, g, lead, barW, pad, beatW: (barW - pad) / song.beats, from: i, count: own.length } });
    }
    return out;
  }, [bars, w, song.key, song.beats, fill, choir, tight]);
  const current = useRef(-1), shown = useRef<number | null>(null);
  const handle = useRef<StaffHandle>(null);
  useImperativeHandle(handle, () => ({
    follow(beat) {
      const i = systems.findIndex(({ geo }) => beat < (geo.from + geo.count) * song.beats), next = beat < 0 ? 0 : i;
      if (next < 0 || current.current === next) return;
      current.current = next; const line = lines.current[next]?.parentElement;
      // Show the line after this one too, since singers read ahead.
      (line?.nextElementSibling ?? line)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); line?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    beatAt(x, y) {
      // The nearest line of music, so a drag may stray above or below it.
      let best: { away: number; i: number; box: DOMRect } | undefined;
      lines.current.slice(0, systems.length).forEach((el, i) => { const b = el!.parentElement!.getBoundingClientRect(), away = Math.max(b.top - y, y - b.bottom, 0); if (!best || away < best.away) best = { away, i, box: b }; });
      if (!best) return null;
      const { geo } = systems[best.i], along = x - best.box.left - geo.lead, bar = Math.max(0, Math.min(geo.count - 1, Math.floor(along / geo.barW)));
      const within = Math.floor(((along - bar * geo.barW - geo.pad) / geo.beatW) * 2) / 2;
      return (geo.from + bar) * song.beats + Math.max(0, Math.min(song.beats - 0.5, within));
    },
    setBeat(beat) {
      shown.current = beat;
      systems.forEach(({ geo }, i) => {
        const el = lines.current[i]; if (!el) return;
        const at = beat === null ? -1 : Math.max(0, beat) - geo.from * song.beats, mine = at >= 0 && at < geo.count * song.beats;
        el.style.opacity = mine ? '1' : '0';
        if (!mine) return;
        const bar = Math.floor(at / song.beats);
        el.style.transform = `translateX(${geo.lead + bar * geo.barW + geo.pad + (at - bar * song.beats) * geo.beatW}px)`;
        if (current.current !== i) { current.current = i; el.parentElement!.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      });
      if (beat === null) current.current = -1;
    },
  }), [systems, song.beats]);
  useImperativeHandle(ref, () => handle.current!, [systems, song.beats]);
  // Keep the line in place when the staff is laid out again.
  useLayoutEffect(() => { if (shown.current !== null) handle.current?.setBeat(shown.current); }, [systems]);
  return (
    <div ref={box} className="staff">
      {systems.map(({ geo, bars: own }, i) => (
        <div key={i} className="system">
          {(() => {
            const last = i === systems.length - 1 && !maxBars, mine = <System key="mine" song={song} bars={own} geo={geo} look={look} shift={shift} first={i === 0} last={last} selected={selected} onPick={onPick} marks={marks} plain={plain} tight={tight} />;
            if (!others.length) return mine;
            const rest = others.map((o, k) => <div key={k} className={drawn[k].plain ? '' : 'theirs'}><System song={o} bars={over[k].bars.slice(geo.from, geo.from + geo.count)} geo={geo} look={look} shift={over[k].shift} first={i === 0} last={last} plain={plain} theirs tight /></div>), below = (k: number) => !!drawn[k].below;
            return <div className="parts">{rest.filter((_, k) => !below(k))}{mine}{rest.filter((_, k) => below(k))}</div>;
          })()}
          <div className="playhead" ref={(el) => { lines.current[i] = el; }} />
        </div>
      ))}
    </div>
  );
});
