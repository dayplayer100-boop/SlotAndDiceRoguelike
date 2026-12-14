import { useEffect, useState, type ReactNode } from 'react';
import { FACE_INFO, RELICS, SYMBOLS } from '../game/data';
import type { Face, Sym } from '../game/types';

export function Bar({ value, max, color, label }: { value: number; max: number; color: string; label?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="relative h-4 w-full overflow-hidden rounded-full bg-black/50 ring-1 ring-white/10">
      <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${pct}%` }} />
      <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white drop-shadow">
        {label ?? `${Math.max(0, value)}/${max}`}
      </div>
    </div>
  );
}

export function FaceChip({ face, small }: { face: Face; small?: boolean }) {
  const info = FACE_INFO[face.kind];
  return (
    <span className={`inline-flex items-center gap-0.5 ${small ? 'text-xs' : 'text-base'}`}>
      <span>{info.icon}</span>
      {face.v > 0 && <span className="font-black">{face.v}</span>}
    </span>
  );
}

export function faceText(face: Face) {
  const info = FACE_INFO[face.kind];
  return `${info.label}${face.v > 0 ? ` ${face.v}` : ''}`;
}

export function SymIcon({ sym, className = '' }: { sym: Sym; className?: string }) {
  return <span className={className}>{SYMBOLS[sym].icon}</span>;
}

export function RelicRow({ relics, onInfo }: { relics: string[]; onInfo?: (id: string) => void }) {
  if (relics.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {relics.map((r) => (
        <button
          key={r}
          onClick={() => onInfo?.(r)}
          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-sm ring-1 ring-amber-300/30"
          title={`${RELICS[r].name}: ${RELICS[r].desc}`}
        >
          {RELICS[r].icon}
        </button>
      ))}
    </div>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-3 sm:items-center" onClick={onClose}>
      <div
        className="panel max-h-[85vh] w-full max-w-md overflow-y-auto bg-zinc-900/95 p-4"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/** Returns true for `ms` after `key` changes. */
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
