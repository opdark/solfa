import { useEffect, useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './kit';

interface SelectProps<T> { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }

/** A dropdown: opens beside its button, works by touch, mouse, arrow keys or typing a name. */
export function Select<T extends string | number>({ label, value, options, onChange }: SelectProps<T>) {
  const id = useId(), button = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const chosen = Math.max(0, options.findIndex(([v]) => v === value));
  const [active, setActive] = useState(chosen);
  const [place, setPlace] = useState<{ left: number; top: number; height: number }>();

  const show = () => { setActive(chosen); setOpen(true); };
  const pick = (i: number) => { setOpen(false); button.current!.focus(); if (options[i][0] !== value) onChange(options[i][0]); };

  useLayoutEffect(() => {
    if (!open) { setPlace(undefined); return; }
    const r = button.current!.getBoundingClientRect(), wanted = Math.min(options.length * 40 + 8, 288);
    const below = innerHeight - r.bottom - 12, above = r.top - 12, down = below >= wanted || below >= above, height = Math.min(wanted, down ? below : above);
    setPlace({ left: Math.max(8, Math.min(r.left, innerWidth - 144 - 8)), top: down ? r.bottom + 4 : r.top - height - 4, height });
  }, [open, options.length]);
  useEffect(() => { if (place) list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [place, active]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { const t = e.target as Node; if (!list.current?.contains(t) && !button.current?.contains(t)) setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', away); addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', away); removeEventListener('resize', close); };
  }, [open]);

  const key = (e: KeyboardEvent) => {
    const last = options.length - 1;
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } return; }
    if (e.key === 'Tab') { setOpen(false); return; }
    const to = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) { e.preventDefault(); setActive(to); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key.length === 1) {
      const order = options.map((_, i) => (active + 1 + i) % options.length), hit = order.find((i) => options[i][1].toLowerCase().startsWith(e.key.toLowerCase()));
      if (hit !== undefined) setActive(hit);
    }
  };
  return (
    <div className="select">
      <span id={`${id}l`}>{label}</span>
      <button ref={button} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}o`} aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={key}><span id={`${id}v`}>{options[chosen][1]}</span><Icon name="open" size={16} /></button>
      {open && createPortal(
        <ul ref={list} id={`${id}o`} role="listbox" aria-labelledby={`${id}l`} className="options" style={place ? { left: place.left, top: place.top, maxHeight: place.height } : { visibility: 'hidden' }}>
          {options.map(([v, t], i) => (
            <li key={v} id={`${id}-${i}`} role="option" aria-selected={v === value} className={i === active ? 'active' : ''} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(i); }} onClick={() => pick(i)}>
              {t}{v === value && <Icon name="check" size={16} />}
            </li>
          ))}
        </ul>, document.body)}
    </div>
  );
}

interface SliderProps { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }

export function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  const track = useRef<HTMLDivElement>(null);
  // Follow the finger directly; saved values arrive a moment later.
  const [held, setHeld] = useState<number>();
  const shown = held ?? value, part = (shown - min) / (max - min);
  const set = (v: number) => { const next = Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step)); if (next !== shown) onChange(next); return next; };
  const drag = (e: PointerEvent) => { const r = track.current!.getBoundingClientRect(); setHeld(set(min + ((e.clientX - r.left) / r.width) * (max - min))); };
  const key = (e: KeyboardEvent) => {
    const to = { ArrowRight: shown + step, ArrowUp: shown + step, ArrowLeft: shown - step, ArrowDown: shown - step, PageUp: shown + step * 5, PageDown: shown - step * 5, Home: min, End: max }[e.key];
    if (to !== undefined) { e.preventDefault(); set(to); }
  };
  return (
    <div className="field">
      <div className="row"><strong className="grow">{label}</strong><span className="value">{shown}</span></div>
      <div className="slider" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={shown} onKeyDown={key}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={(e) => { if (held !== undefined) drag(e); }}
        onPointerUp={() => setHeld(undefined)} onPointerCancel={() => setHeld(undefined)}>
        <div ref={track} className="track"><i style={{ width: `${part * 100}%` }} /><b style={{ left: `${part * 100}%` }} /></div>
      </div>
    </div>
  );
}

export function TextField({ label, onText, ...rest }: { label: string; onText: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
  return <label className="text-field"><span>{label}</span><input type="text" autoComplete="off" spellCheck={false} {...rest} onChange={(e) => onText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>;
}
