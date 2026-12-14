import { useEffect, useState, type ReactNode } from 'react';
import { Sprite } from '../art/Sprite';
import { FACE_INFO, RARITY, RARITY_COLOR, RELICS } from '../game/data';
import { fmt } from '../game/format';
import type { Face } from '../game/types';

export function Bar({ value, max, color, label, h = 14 }: { value: number; max: number; color: string; label?: ReactNode; h?: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const steps = Math.round(pct / 5) * 5; // chunky 5% steps
  return (
    <div className="relative w-full bg-ink px-border" style={{ height: h }}>
      <div className="h-full transition-[width] duration-300 ease-[steps(5)]" style={{ width: `${steps}%`, background: color }} />
      <div className="absolute inset-x-0 top-0 h-[3px] bg-white/25" style={{ width: `${steps}%` }} />
      <div className="absolute inset-0 flex items-center justify-center font-pixel text-[8px] text-white text-outline">
        {label ?? `${fmt(Math.max(0, value))}/${fmt(max)}`}
      </div>
    </div>
  );
}

export function faceText(face: Face) {
  const info = FACE_INFO[face.kind];
  if (face.kind === 'xmult') return `×${1 + face.v / 100} MULTI`;
  if (face.kind === 'skull') return `EXEK ${face.v}%`;
  return `${info.label}${face.v > 0 ? ` ${face.v}` : ''}`;
}

/** A die face tile: sprite + value. */
export function FaceTile({ face, size = 44 }: { face: Face; size?: number }) {
  const info = FACE_INFO[face.kind];
  const v = face.kind === 'xmult' ? `×${1 + face.v / 100}` : face.kind === 'skull' ? `${face.v}%` : face.v > 0 ? String(face.v) : '';
  return (
    <span className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <Sprite name={info.sprite} size={size * 0.68} />
      {v && (
        <span className="absolute -bottom-0.5 -right-0.5 font-pixel text-white text-outline" style={{ fontSize: Math.max(7, size * 0.2) }}>
          {v}
        </span>
      )}
    </span>
  );
}

export function RelicIcon({ id, size = 22, onClick }: { id: string; size?: number; onClick?: () => void }) {
  const r = RELICS[id];
  return (
    <button
      onClick={onClick}
      className="flex shrink-0 items-center justify-center bg-ink"
      style={{ width: size + 8, height: size + 8, boxShadow: `inset 0 0 0 2px ${RARITY_COLOR[r.rarity]}` }}
      title={`${r.name} (${RARITY[r.rarity]}): ${r.desc}`}
    >
      <Sprite name={r.sprite} size={size} />
    </button>
  );
}

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4" onClick={onClose}>
      <div
        className={`px-panel max-h-[92vh] w-full overflow-y-auto px-4 pb-4 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {onClose ? (
          <div className="sticky top-0 z-10 -mx-4 mb-2 flex justify-start bg-plum px-2 pt-2 pb-1">
            <button className="px-btn btn-dark px-3 py-1 text-[9px]" onClick={onClose}>◀ ZURÜCK</button>
          </div>
        ) : <div className="h-4" />}
        {children}
      </div>
    </div>
  );
}

export function Title({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h2 className={`font-pixel text-gold text-outline ${className}`}>{children}</h2>;
}

/** Returns true for `ms` after `key` changes (ignores the initial value 0). */
export function useAnimating(key: number, ms: number) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (key === 0) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return on;
}
