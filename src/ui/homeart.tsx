import type { ReactNode } from 'react';
import type { Place } from './places';

const INK = '#0A4F50';
/** The picture on each button of the home page, 100 by 100, to its edges. */
const ART: Record<Place, { from: string; to: string; art: ReactNode }> = {
  // A week on a calendar, with today's practice ticked.
  today: { from: '#F79A7E', to: '#D9543F', art: <>
    <rect x="21" y="27" width="58" height="55" rx="9" fill="#7A1F14" opacity=".22" />
    <rect x="21" y="23" width="58" height="55" rx="9" fill="#fff" /><path d="M21 38V32a9 9 0 0 1 9-9h40a9 9 0 0 1 9 9v6Z" fill={INK} />
    <path d="M35 17v11M65 17v11" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={29 + (i % 4) * 11.6} y={i < 4 ? 46 : 58} width="7.5" height="7.5" rx="2.2" fill={i < 5 ? '#8CCBC4' : '#DCE5EA'} />)}
    <circle cx="70" cy="71" r="15" fill="#F2B33D" stroke="#fff" strokeWidth="3.5" /><path d="M63.5 71.500l4.5 4.5 8.5-9" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></> },
  // Sheets of music with a pair of beamed notes in front.
  songs: { from: '#F8CB62', to: '#DB8E22', art: <>
    <rect x="30" y="17" width="46" height="60" rx="6" fill="#fff" opacity=".6" transform="rotate(10 53 47)" />
    <rect x="22" y="20" width="48" height="62" rx="6" fill="#6B3F00" opacity=".2" transform="rotate(-5 46 47)" />
    <g transform="rotate(-5 46 47)"><rect x="22" y="16" width="48" height="62" rx="6" fill="#fff" />
      {[24, 45].map((y) => [0, 1, 2, 3, 4].map((i) => <path key={`${y}${i}`} d={`M28 ${y + i * 3.4}h36`} stroke="#A9B9C4" strokeWidth="1.1" />))}
      {[[33, 36], [41, 32.5], [49, 29], [57, 25.5], [33, 50], [41, 55]].map(([x, y]) => <g key={`${x}${y}`} fill={INK} stroke={INK}><ellipse cx={x} cy={y} rx="2.7" ry="2.1" stroke="none" /><path d={`M${x + 2.3} ${y}v-8.5`} strokeWidth="1.2" /></g>)}</g>
    <g fill={INK} stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" paintOrder="stroke"><path d="M55 80V53l28-7v28h-5V57.500l-18 4.500v18Z" /><ellipse cx="53.5" cy="80" rx="7.5" ry="5.8" transform="rotate(-18 53.5 80)" /><ellipse cx="76.5" cy="74" rx="7.5" ry="5.8" transform="rotate(-18 76.5 74)" /></g>
    <path d="M55 80V53l28-7v28h-5V57.500l-18 4.500v18Z" fill={INK} /></> },
  // The road through the lessons, up to its flag.
  lessons: { from: '#7CCBEA', to: '#2C7FAE', art: <>
    <circle cx="25" cy="25" r="8" fill="#FFE39A" />
    <path d="M0 62C18 46 34 48 50 56S84 60 100 46V100H0Z" fill="#4FA79C" /><path d="M0 76C22 62 44 70 60 74s28-2 40-8v34H0Z" fill="#1C7A74" />
    <path d="M22 104C30 88 78 92 76 80S34 74 38 63 62 56 63 47" fill="none" stroke="#0A4F50" strokeOpacity=".35" strokeWidth="15" strokeLinecap="round" transform="translate(0 2)" />
    <path d="M22 104C30 88 78 92 76 80S34 74 38 63 62 56 63 47" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" />
    <path d="M22 104C30 88 78 92 76 80S34 74 38 63 62 56 63 47" fill="none" stroke="#2C7FAE" strokeWidth="1.9" strokeDasharray="5 4.5" />
    <path d="M63 47V17" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /><path d="M64.5 17.500C72 13 78 22 87 17.500V33C78 37.5 72 28.5 64.5 33Z" fill="#E4573F" /></> },
};
export const HomeArt = ({ of }: { of: Place }) => (
  <svg className="art" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id={`art-${of}`} x2="0" y2="1"><stop stopColor={ART[of].from} /><stop offset="1" stopColor={ART[of].to} /></linearGradient></defs><rect width="100" height="100" fill={`url(#art-${of})`} />{ART[of].art}</svg>
);
