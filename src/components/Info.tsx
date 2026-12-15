import { useEffect, useState, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react';
import { Glyph, RingGlyph } from '../art/icons';
import { CLASS_NAME, COMBOS, RARITY, RELICS, SYMBOLS } from '../game/data';
import { bagCounts, sellValue } from '../game/engine';
import { comboBase } from '../game/score';
import { RINGS } from '../game/rings';
import type { ComboId, Sym } from '../game/types';
import { Modal } from './common';

/** Inhalt des Info-Fensters (lange gedrückt halten). */
export interface Info {
  title: string;
  sub?: string;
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
        <div className="text-[17px] font-extrabold text-gbx text-glow">{info.title}</div>
        {info.sub && <div className="text-[11px] font-semibold text-gb2">{info.sub}</div>}
        <div className="text-[13px] leading-snug text-gb3">{info.desc}</div>
        <button className="px-btn btn-dark mt-2 w-full" onClick={close}>Schließen</button>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------ Info-Bausteine

const big = (n: ReactNode, lcd = true) => <span className={`${lcd ? 'lcd' : 'inv bg-gb0'} flex h-16 w-16 items-center justify-center rounded-2xl`}>{n}</span>;

export const symInfo = (sym: Sym, level = 0): Info => ({
  title: SYMBOLS[sym].name,
  sub: sym === 'blank' ? undefined : `Symbol${SYMBOLS[sym].cls ? ` · Gruppe ${CLASS_NAME[SYMBOLS[sym].cls!]}` : ''} · ${SYMBOLS[sym].points} Punkte${level > 0 ? ` · Stufe ${level} (+${level * 50}%)` : ''}`,
  icon: big(<Glyph name={sym} size={50} />),
  desc: SYMBOLS[sym].desc,
});

export const ringInfo = (key: string, grow = 0): Info => {
  const g = RINGS[key];
  return {
    title: g.name,
    sub: `${RARITY[g.rarity]}er Ring · Verkauf ${sellValue(key)} Gold${g.growing && grow ? ` · gewachsen: ${Math.round(grow * 100) / 100}` : ''}`,
    icon: big(<RingGlyph rarity={g.rarity} size={50} />, false),
    desc: <>{g.desc}<br /><span className="text-gb2">Ringe wirken nach jedem Zug, von links nach rechts.</span></>,
  };
};

export const relicInfo = (id: string): Info => {
  const r = RELICS[id];
  return { title: r.name, sub: `Relikt · ${RARITY[r.rarity]}`, icon: big(<Glyph name={r.icon} size={50} />, false), desc: r.desc };
};

export const comboInfo = (c: ComboId, lv = 0): Info => {
  const d = COMBOS[c];
  const b = comboBase(c, lv);
  return {
    title: d.name,
    sub: `Kombo · Stufe ${lv + 1} · ${b.p} Punkte × ${b.m} Multi`,
    desc: <>{d.desc}<br /><span className="text-gb2">Jede Stufe: +{d.lp} Punkte, +{d.lm} Multi (Baupläne im Laden).</span></>,
  };
};

export const bagInfo = (bag: Sym[], levels: Partial<Record<Sym, number>> = {}): Info => ({
  title: 'Automat',
  sub: `${bag.length} Symbole`,
  icon: big(<Glyph name="reel" size={50} />, false),
  desc: (
    <span className="grid grid-cols-2 gap-x-4 gap-y-1 text-left">
      {bagCounts(bag).map(([s, k]) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="lcd inline-flex rounded-md p-[2px]"><Glyph name={s} size={18} /></span>
          <b>{k}× {SYMBOLS[s].name}{levels[s] ? ` +${levels[s]}` : ''}</b>
          <span className="text-gb2">{Math.round((k / bag.length) * 100)}%</span>
        </span>
      ))}
    </span>
  ),
});
