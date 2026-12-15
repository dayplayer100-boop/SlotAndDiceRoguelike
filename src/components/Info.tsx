import { useEffect, useState, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react';
import { Sprite } from '../art/Sprite';
import { RARITY, RARITY_COLOR, RELICS, SYMBOLS, SYMBOL_BASE } from '../game/data';
import { RINGS, ringSellValue, RING_BAND } from '../game/rings';
import type { Sym } from '../game/types';
import { Modal } from './common';

/** Inhalt des Info-Fensters (lange gedrückt halten). */
export interface Info {
  title: string;
  sub?: string;
  color?: string;
  icon?: ReactNode;
  desc: ReactNode;
}

let setter: ((i: Info | null) => void) | null = null;
let current: Info | null = null;
let openedAt = 0;

export function showInfo(i: Info) {
  openedAt = Date.now();
  setter?.(i);
}

/** Schließt ein offenes Info-Fenster; true, wenn eines offen war (für die Android-Zurücktaste). */
export function closeInfo() {
  if (!current) return false;
  setter?.(null);
  return true;
}

const HOLD_MS = 420;
let timer = 0;
let fired = false;
let start = { x: 0, y: 0 };

/** Props für „lange drücken → Info“. Ein normales Antippen bleibt unverändert. */
export function hold(info: () => Info) {
  const cancel = () => window.clearTimeout(timer);
  return {
    onPointerDown: (e: PointerEvent) => {
      const ne = e.nativeEvent as globalThis.PointerEvent & { _held?: boolean };
      if (ne._held) return; // innerstes Element gewinnt
      ne._held = true;
      fired = false;
      start = { x: e.clientX, y: e.clientY };
      cancel();
      timer = window.setTimeout(() => {
        fired = true;
        navigator.vibrate?.(15);
        showInfo(info());
      }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 12) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: SyntheticEvent) => e.preventDefault(),
    onClickCapture: (e: SyntheticEvent) => {
      if (!fired) return;
      fired = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}

export function InfoLayer() {
  const [info, setInfo] = useState<Info | null>(null);
  useEffect(() => {
    setter = (i) => {
      current = i;
      setInfo(i);
    };
    return () => {
      setter = null;
    };
  }, []);
  if (!info) return null;
  // der Klick, der dem Loslassen folgt, darf das Fenster nicht sofort schließen
  const close = () => Date.now() - openedAt > 350 && setter?.(null);
  return (
    <Modal onClose={close}>
      <div className="flex flex-col items-center gap-2 text-center">
        {info.icon}
        <div className="font-pixel text-[11px]" style={{ color: info.color ?? '#feae34' }}>{info.title.toUpperCase()}</div>
        {info.sub && <div className="font-pixel text-[7px] text-white/50">{info.sub}</div>}
        <div className="text-[11px] leading-snug text-white/80">{info.desc}</div>
        <button className="px-btn btn-dark mt-2 w-full" onClick={close}>SCHLIESSEN</button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------ Info-Bausteine

export const symInfo = (sym: Sym, level = 0): Info => ({
  title: SYMBOLS[sym].name,
  sub: sym === 'blank' ? undefined : `Symbol · Grundwert ${SYMBOL_BASE[sym]}${level > 0 ? ` · Stufe ${level} (+${level * 50}%)` : ''}`,
  color: SYMBOLS[sym].color,
  icon: <Sprite name={sym} size={56} />,
  desc: SYMBOLS[sym].desc,
});

export const ringInfo = (key: string, grow = 0): Info => {
  const g = RINGS[key];
  return {
    title: g.name,
    sub: `${RARITY[g.rarity]}er Ring · Verkauf ${ringSellValue(key)} G${g.growing ? ` · aktuell ×${Math.round((1 + grow) * 100) / 100}` : ''}`,
    color: RARITY_COLOR[g.rarity],
    icon: <Sprite name="ring" tint={`ring:${RING_BAND[g.rarity]}:${g.gem}`} size={56} />,
    desc: <>{g.desc}<br /><span className="text-white/45">Ringe wirken von links nach rechts.</span></>,
  };
};

export const relicInfo = (id: string): Info => {
  const r = RELICS[id];
  return { title: r.name, sub: `Relikt · ${RARITY[r.rarity]}`, color: RARITY_COLOR[r.rarity], icon: <Sprite name={r.sprite} size={56} />, desc: r.desc };
};

export const reelInfo = (strip: Sym[], n: number, center?: Sym): Info => {
  const counts = new Map<Sym, number>();
  for (const s of strip) counts.set(s, (counts.get(s) ?? 0) + 1);
  return {
    title: `Walze ${n}`,
    sub: `${strip.length} Felder${center ? ` · zeigt ${SYMBOLS[center].name}` : ''}`,
    desc: (
      <span className="flex flex-col gap-1 text-left">
        {[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([s, k]) => (
          <span key={s} className="flex items-center gap-1.5">
            <Sprite name={s} size={16} />
            <b style={{ color: SYMBOLS[s].color }}>{k}× {SYMBOLS[s].name}</b>
            <span className="text-white/45">({Math.round((k / strip.length) * 100)}%)</span>
          </span>
        ))}
      </span>
    ),
  };
};

/** Symbol-Sprite mit Lang-Drück-Info. */
export function SymIcon({ sym, size, level }: { sym: Sym; size: number; level?: number }) {
  return (
    <span className="inline-flex" {...hold(() => symInfo(sym, level))}>
      <Sprite name={sym} size={size} />
    </span>
  );
}
