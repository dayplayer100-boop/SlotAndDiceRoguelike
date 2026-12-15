import { useState } from 'react';
import { Sprite } from '../art/Sprite';
import { RARITY, RARITY_COLOR } from '../game/data';
import type { Action } from '../game/engine';
import { RING_BAND, RINGS, ringSellValue } from '../game/rings';
import type { FxEvent, Run } from '../game/types';
import { hold, ringInfo } from './Info';

export const ringTint = (key: string) => `ring:${RING_BAND[RINGS[key].rarity]}:${RINGS[key].gem}`;

export function RingIcon({ ring, size = 26, grow = 0 }: { ring: string; size?: number; grow?: number }) {
  return (
    <span className="inline-flex" {...hold(() => ringInfo(ring, grow))}>
      <Sprite name="ring" tint={ringTint(ring)} size={size} />
    </span>
  );
}

/** The ring rail: rings resolve left → right. Tap to reorder or sell. */
export function RingRail({ run, dispatch, fx, compact }: { run: Run; dispatch: (a: Action) => void; fx: FxEvent[]; compact?: boolean }) {
  const [sel, setSel] = useState<number | null>(null);
  const slots = Array.from({ length: run.ringSlots }, (_, i) => run.rings[i] ?? null);
  const s = compact ? 22 : 26;
  const selRing = sel !== null ? run.rings[sel] : null;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 bg-ink/80 px-2 py-1" style={{ boxShadow: '0 0 0 3px #140c1c' }}>
        <span className="font-pixel text-[6px] leading-tight text-white/45">RINGE<br />L→R</span>
        {slots.map((r, i) => {
          const evs = fx.filter((e) => e.kind === 'ring' && e.ring === i);
          const last = evs[evs.length - 1];
          return (
            <button
              key={r?.uid ?? `empty${i}`}
              onClick={() => r && setSel(sel === i ? null : i)}
              {...(r ? hold(() => ringInfo(r.key, r.grow)) : {})}
              className="relative flex flex-1 flex-col items-center"
              style={{ minWidth: s + 8 }}
            >
              <span
                key={last?.id ?? 0}
                className={`flex items-center justify-center ${last ? 'ring-pulse' : ''}`}
                style={{
                  width: s + 8, height: s + 8, animationDelay: `${last?.delay ?? 0}ms`,
                  background: '#241a36',
                  boxShadow: `0 0 0 2px ${sel === i ? '#fee761' : r ? RARITY_COLOR[RINGS[r.key].rarity] : '#32244a'}`,
                }}
              >
                {r ? <RingIcon ring={r.key} size={s} grow={r.grow} /> : <Sprite name="emptySlot" size={s} />}
              </span>
              <span className="mt-0.5 max-w-[64px] truncate font-pixel text-[5px] text-white/65">
                {r ? (RINGS[r.key].growing ? `×${Math.round((1 + r.grow) * 100) / 100}` : RINGS[r.key].short) : 'LEER'}
              </span>
              {evs.map((e) => (
                <span key={e.id} className="ring-pop text-gold2 text-outline" style={{ animationDelay: `${e.delay ?? 0}ms` }}>{e.text}</span>
              ))}
            </button>
          );
        })}
      </div>
      {selRing && sel !== null && (
        <div className="flex items-center gap-1.5 bg-plum2 px-2 py-1 text-[9px]" style={{ boxShadow: '0 0 0 2px #140c1c' }}>
          <span className="min-w-0 flex-1 leading-tight">
            <b style={{ color: RARITY_COLOR[RINGS[selRing.key].rarity] }}>{RINGS[selRing.key].name}</b>{' '}
            <span className="text-white/45">({RARITY[RINGS[selRing.key].rarity]})</span> — {RINGS[selRing.key].desc}
          </span>
          <button className="px-btn btn-dark px-2 py-1 text-[8px]" disabled={sel === 0} onClick={() => { dispatch({ type: 'moveRing', from: sel, to: sel - 1 }); setSel(sel - 1); }}>◀</button>
          <button className="px-btn btn-dark px-2 py-1 text-[8px]" disabled={sel >= run.rings.length - 1} onClick={() => { dispatch({ type: 'moveRing', from: sel, to: sel + 1 }); setSel(sel + 1); }}>▶</button>
          <button className="px-btn btn-red px-2 py-1 text-[7px]" onClick={() => { dispatch({ type: 'sellRing', index: sel }); setSel(null); }}>VERKAUF {ringSellValue(selRing.key)}G</button>
        </div>
      )}
    </div>
  );
}
