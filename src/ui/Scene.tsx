import { useEffect, useRef } from 'react';
import type { Syllable } from '../music/theory';
import photo from './singer.webp';

/** The note colours, lightened to stand on a dark stage. */
const LIGHT: Record<Syllable, string> = { do: '#FFB3A6', re: '#FFC48C', mi: '#FFE08C', fa: '#A9E2B8', sol: '#9CDDF4', la: '#BAC6FF', ti: '#E4B9EC' };
/** Note heads, one unit in radius. */
const HEAD: Record<Syllable, string> = {
  do: 'M0-1L1.12.85H-1.12Z', re: 'M-1.12-.7H1.12A1.12 1.6 0 0 1-1.12-.7Z', mi: 'M0-1.05L1.18 0L0 1.05L-1.18 0Z', fa: 'M-1.12-.9H1.12V.9Z',
  sol: 'M-1.12 0A1.12.95 0 1 1 1.12 0A1.12.95 0 1 1-1.12 0Z', la: 'M-1-.85H1V.85H-1Z', ti: 'M-1-.25A1 .75 0 0 1 1-.25L0 1Z',
};
const TUNE: [Syllable, number][] = [['do', -2], ['mi', 0], ['sol', 2], ['la', 3], ['sol', 2], ['fa', 1], ['re', -1], ['ti', 4], ['do', 5], ['la', 3]];
const ease = (x: number) => { const v = Math.max(0, Math.min(1, x)); return v * v * (3 - 2 * v); };

/** Where the mouth is in the photo, and how tall the photo is for its width. */
const MOUTH = [.497, .366], TALL = 700 / 720;

/** A singer on a stage whose voice becomes a staff, with notes travelling along it. Still for anyone who asks for less motion. */
export function Scene({ fresh }: { /** Draws itself in once. */ fresh: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, calm = matchMedia('(prefers-reduced-motion: reduce)'), singer = new Image(), heads = Object.fromEntries(Object.entries(HEAD).map(([k, d]) => [k, new Path2D(d)])) as Record<Syllable, Path2D>;
    let raf = 0, began = 0, came = 0;
    const draw = (t: number, shown: number) => {
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const wide = w > h * 1.1, wp = Math.min(wide ? w * .52 : w * 1.22, (wide ? h : h - 76) / TALL), mx = wide ? Math.max(w * .25, wp * .46) : w * .41, my = h - wp * TALL * (1 - MOUTH[1]);
      // Two stage lights that sway slowly.
      for (const [at, swing, wideness, light] of [[.98, .16, .3, .045], [.62, -.12, .24, .03]]) {
        g.save(); g.translate(w * at, -h * .12); g.rotate(.5 + swing * Math.sin(t * .23 + at * 9)); const reach = h * 1.12, beam = g.createLinearGradient(0, 0, 0, reach); beam.addColorStop(0, `rgba(126,224,214,${light})`); beam.addColorStop(1, 'rgba(126,224,214,0)');
g.fillStyle = beam; for (let k = 1; k <= 4; k++) { const s = (reach * wideness * k) / 4; g.beginPath(); g.moveTo(-2 * k, 0); g.lineTo(2 * k, 0); g.lineTo(s, reach); g.lineTo(-s, reach); g.fill(); } g.restore();
      }
      // The dark she stands in, so that the photo has no edge.
      g.save(); g.translate(mx + wp * .04, my + wp * .16); g.scale(1, .9); const dark = g.createRadialGradient(0, 0, wp * .3, 0, 0, wp * .86); dark.addColorStop(0, '#06161AF2'); dark.addColorStop(.35, '#06161AC0'); dark.addColorStop(.7, '#06161A40'); dark.addColorStop(1, '#06161A00'); g.fillStyle = dark; g.fillRect(-wp, -wp, wp * 2, wp * 2); g.restore();
      if (singer.complete && singer.naturalWidth) { came ||= t; g.globalAlpha = calm.matches || !fresh ? 1 : ease((t - came) / .7); g.drawImage(singer, mx - wp * MOUTH[0], h - wp * TALL, wp, wp * TALL); g.globalAlpha = 1; }
      const far = w - mx + 20, wave = Math.min(h * .09, 46), grow = Math.min(h * .062, wide ? 30 : 21);
      const mid = (u: number) => my - h * (wide ? .2 : .3) * ease(u) + wave * Math.sin(u * (wide ? 8 : 5) - t * .7) * ease(u * 1.6), gap = (u: number) => .8 + grow * ease(u * 1.25);
      // The staff, from the mouth outwards.
      g.lineWidth = 1.5; const line = g.createLinearGradient(mx, 0, w, 0); line.addColorStop(0, '#FFFFFF20'); line.addColorStop(.35, '#FFFFFF80'); line.addColorStop(1, '#FFFFFF80'); g.strokeStyle = line;
      for (let k = -2; k <= 2; k++) { g.beginPath(); for (let i = 0; i <= 90; i++) { const u = (i / 90) * shown; g.lineTo(mx + wp * .025 + u * far, mid(u) + k * gap(u)); } g.stroke(); }
      const n = wide ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const u = (i / n + t * (wide ? .022 : .032)) % 1, turn = Math.floor(i / n + t * (wide ? .022 : .032)), [name, step] = TUNE[((i - turn * n) % TUNE.length + TUNE.length) % TUNE.length], r = gap(u) * .56, x = mx + wp * .025 + u * far, y = mid(u) + (2 - step / 2) * gap(u);
        g.save(); g.globalAlpha = ease((u - .06) * 7) * ease((shown - u) * 8 + (shown === 1 ? 1 : 0)); g.fillStyle = g.strokeStyle = LIGHT[name];
        // Tails up on the low half of the staff, down on the high half.
        const up = step < 4; g.lineWidth = Math.max(1.2, r * .2); g.beginPath(); g.moveTo(x + (up ? r : -r), y); g.lineTo(x + (up ? r : -r), y + (up ? -1 : 1) * gap(u) * 3.2); g.stroke();
        g.translate(x, y); g.scale(r, r); g.fill(heads[name]); g.restore();
      }
    };
    const frame = (now: number) => { began ||= now; const s = (now - began) / 1000; draw(s + 9, fresh ? ease(s / 1.6) || .001 : 1); raf = requestAnimationFrame(frame); };
    const start = () => { cancelAnimationFrame(raf); if (calm.matches) draw(9, 1); else raf = requestAnimationFrame(frame); };
    singer.onload = () => { if (calm.matches) draw(9, 1); }; singer.src = photo;
    const o = new ResizeObserver(() => { if (calm.matches) draw(9, 1); }); o.observe(c); calm.addEventListener('change', start); start();
    return () => { cancelAnimationFrame(raf); o.disconnect(); calm.removeEventListener('change', start); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
