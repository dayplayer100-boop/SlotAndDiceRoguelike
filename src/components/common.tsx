import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Glyph, RingGlyph } from '../art/icons';
import { RELICS } from '../game/data';
import { RINGS } from '../game/rings';
import { fmt } from '../game/format';
import type { RingInst, Sym } from '../game/types';
import { hold, relicInfo, ringInfo, showInfo, symInfo } from './Info';

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-gbk/75 p-3 backdrop-blur-[2px]" onClick={onClose}>
      <div className={`panel-solid card-in scroll-thin max-h-[94vh] w-full overflow-y-auto p-4 ${wide ? 'max-w-3xl' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function Title({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`font-pixel uppercase text-gbx text-glow ${className}`}>{children}</h2>;
}

/** Seltenheit als Punkte ●●○○. */
export function Rarity({ r }: { r: number }) {
  return (
    <span className="inline-flex gap-[3px]" aria-label={`Seltenheit ${r + 1}`}>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`h-[5px] w-[5px] rounded-full ${i <= r ? 'bg-gbx' : 'bg-gb1'}`} />
      ))}
    </span>
  );
}

/** Symbol auf heller LCD-Kachel, lange drücken → Info. */
export function SymTile({ sym, size = 36, level, className = '', info = true }: { sym: Sym; size?: number; level?: number; className?: string; info?: boolean }) {
  return (
    <span
      className={`lcd relative inline-flex shrink-0 items-center justify-center rounded-[9px] ${className}`}
      style={{ width: size, height: size }}
      {...(info ? hold(() => symInfo(sym, level)) : {})}
    >
      <Glyph name={sym} size={size * 0.78} />
      {!!level && <span className="absolute -right-1 -top-1 rounded-full bg-gb0 px-1 text-[8px] font-extrabold text-gbx">+{level}</span>}
    </span>
  );
}

export function RelicIcon({ id, size = 22 }: { id: string; size?: number }) {
  const r = RELICS[id];
  return (
    <button
      onClick={() => showInfo(relicInfo(id))}
      {...hold(() => relicInfo(id))}
      className="inv flex shrink-0 items-center justify-center rounded-[9px] bg-gb0/70"
      style={{ width: size + 10, height: size + 10, boxShadow: `inset 0 0 0 1.5px ${r.rarity >= 2 ? '#d9f08a' : 'rgba(155,188,15,.35)'}` }}
      aria-label={r.name}
    >
      <Glyph name={r.icon} size={size} />
    </button>
  );
}

/** Ring im Ringband: Grafik + Kurztext. */
export function RingChip({ ring, w = 62, active, dim, onClick }: { ring: RingInst; w?: number; active?: boolean; dim?: boolean; onClick?: () => void }) {
  const g = RINGS[ring.key];
  return (
    <button
      onClick={onClick ?? (() => showInfo(ringInfo(ring.key, ring.grow)))}
      {...hold(() => ringInfo(ring.key, ring.grow))}
      className={`inv relative flex shrink-0 flex-col items-center justify-center rounded-[11px] py-1 transition-all duration-200 ${active ? 'chain-glow -translate-y-1 scale-110 bg-gb1' : 'bg-gb0/70'} ${dim ? 'opacity-35' : ''}`}
      style={{ width: w, boxShadow: active ? undefined : `inset 0 0 0 1.5px ${g.rarity >= 2 ? '#d9f08a' : 'rgba(155,188,15,.3)'}` }}
      aria-label={g.name}
    >
      <RingGlyph rarity={g.rarity} size={24} />
      <span className="max-w-full truncate px-1 text-[8.5px] font-extrabold leading-tight text-gb3">{g.short}</span>
    </button>
  );
}

export function Gold({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span className={`inv inline-flex items-center gap-1 num ${className}`}>
      <Glyph name="coin" size={15} />
      {fmt(n)}
    </span>
  );
}

export function Bar({ value, max, h = 10, label }: { value: number; max: number; h?: number; label?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="relative w-full overflow-hidden rounded-full bg-gb0" style={{ height: h, boxShadow: 'inset 0 0 0 1px rgba(155,188,15,.25)' }}>
      <div className="bar-fill h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#8bac0f,#d9f08a)', boxShadow: '0 0 10px rgba(217,240,138,.6)' }} />
      {label && <div className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-gb0">{label}</div>}
    </div>
  );
}

/** Zahl, die weich zum Zielwert hochzählt. */
export function useCountUp(target: number, ms = 450) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  const cur = useRef(target);
  useEffect(() => {
    from.current = cur.current;
    if (from.current === target) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - (1 - k) ** 3;
      cur.current = from.current + (target - from.current) * e;
      setV(cur.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** Bleibt `ms` lang true, nachdem sich `key` geändert hat. */
export function useFlag(key: unknown, ms: number) {
  const [on, setOn] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return on;
}

/** Mini-Raster einer Gewinnlinie (3 Reihen × Walzen). */
export function LineIcon({ rows, cell = 4 }: { rows: number[]; cell?: number }) {
  return (
    <span className="inline-grid shrink-0 gap-[1.5px] rounded-[3px] bg-gb0 p-[2px]" style={{ gridTemplateColumns: `repeat(${rows.length}, ${cell}px)` }}>
      {[0, 1, 2].flatMap((r) => rows.map((rr, i) => (
        <span key={`${r}-${i}`} className={`rounded-[1px] ${rr === r ? 'bg-gbx' : 'bg-gb1'}`} style={{ width: cell, height: cell }} />
      )))}
    </span>
  );
}
