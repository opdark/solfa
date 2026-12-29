import { useEffect, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none" />,
  start: <path d="M6 5.5v13M18.5 6v12L9.5 12z" fill="currentColor" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
  back: <path d="M15 5l-7 7 7 7" />, next: <path d="M9 5l7 7-7 7" />, open: <path d="M6 9.5l6 6 6-6" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />, down: <path d="M12 5v14M6 13l6 6 6-6" />,
  minus: <path d="M5 12h14" />, plus: <path d="M5 12h14M12 5v14" />, check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} />, sync: <path d="M4 12h3l2-6 4 12 2-6h5" />,
  import: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  steps: <path d="M4 18h5v-5h5V8h6" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, map: <path d="M7 20h7a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h7" />,
  repeat: <path d="M4 11V9.5a3 3 0 0 1 3-3h12M16 3.5l3 3-3 3M20 13v1.5a3 3 0 0 1-3 3H5M8 20.5l-3-3 3-3" />,
  redo: <path d="M5 12a7 7 0 1 0 2.5-5.4M5 4v4h4" />, trash: <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
);

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName; primary?: boolean };
export const Button = ({ icon, primary, children, className = '', ...rest }: BtnProps) => (
  <button type="button" className={`btn ${primary ? 'primary' : ''} ${className}`} {...rest}>{icon && <Icon name={icon} />}<span>{children}</span></button>
);
export const IconButton = ({ icon, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) => (
  <button type="button" className="icon-btn" aria-label={label} data-tip={label} {...rest}><Icon name={icon} size={20} /></button>
);
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="choice" role="group" aria-label={label}>{options.map(([k, t]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div>;
}
/** Parts of one screen, with a line under the open one. */
export function Tabs<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by) return;
    e.preventDefault(); const next = (options.findIndex(([k]) => k === value) + by + options.length) % options.length; onChange(options[next][0]); (e.currentTarget.children[next] as HTMLElement).focus();
  };
  return <div className="tabs" role="tablist" aria-label={label} onKeyDown={key}>{options.map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={k === value} tabIndex={k === value ? 0 : -1} onClick={() => onChange(k)}>{t}</button>)}</div>;
}
/** The one main action of a screen, within thumb reach. */
export const RoundButton = ({ icon, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) => (
  <button type="button" className={`round ${icon === 'stop' || icon === 'pause' ? 'stop' : ''}`} aria-label={label} {...rest}><Icon name={icon} size={30} /></button>
);
/** Slides up from the bottom on a phone, sits in the middle on a larger screen. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current!.showModal(); }, []);
  return <dialog ref={ref} className="sheet" aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}><div>{children}<button type="button" className="for-readers" onClick={() => ref.current!.close()}>Close</button></div></dialog>;
}
export const go = (path: string) => { location.hash = path; };
/** Moves on without leaving the current screen in the back history. */
export const swap = (path: string) => { location.replace('#' + path); };
