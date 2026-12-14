import { useEffect, useMemo, useState } from 'react';
import { FACE_INFO, SYMBOLS } from '../game/data';
import { ascensionMods, symAt, visibleSym, type Action } from '../game/engine';
import type { Combat as CombatT, Intent, Run, Sym } from '../game/types';
import { Bar, FaceChip, faceText, useAnimating } from './common';

const ALL_SYMS: Sym[] = ['dagger', 'shield', 'coin', 'poison', 'mult'];

function intentView(i: Intent, dmgAdd: number, charged: boolean) {
  const m = charged ? 2 : 1;
  switch (i.type) {
    case 'attack':
      return { icon: '⚔️', text: `${(i.v + dmgAdd) * m}${i.hits > 1 ? `×${i.hits}` : ''}`, tone: 'bg-rose-600' };
    case 'block':
      return { icon: '🛡️', text: `${i.v + dmgAdd}`, tone: 'bg-sky-600' };
    case 'attackBlock':
      return { icon: '⚔️🛡️', text: `${(i.v + dmgAdd) * m}/${i.b + dmgAdd}`, tone: 'bg-indigo-600' };
    case 'debuff':
      return {
        icon: i.debuff === 'weak' ? '💫' : i.debuff === 'jam' ? '🧷' : '☠️',
        text: i.debuff === 'weak' ? `Weak ${i.v}` : i.debuff === 'jam' ? `Jam ${i.v}` : `Poison ${i.v}`,
        tone: 'bg-purple-600',
      };
    case 'charge':
      return { icon: '⚡', text: 'Charging', tone: 'bg-amber-600' };
    case 'heal':
      return { icon: '💚', text: `Heal ${i.v}`, tone: 'bg-emerald-600' };
  }
}

function ReelView({
  c, i, selected, slotTarget, onTap,
}: { c: CombatT; i: number; selected: boolean; slotTarget: boolean; onTap: () => void }) {
  const r = c.reels[i];
  const [spinning, setSpinning] = useState(false);
  const held = r.locked || !!r.forced;
  useEffect(() => {
    if (c.spinKey === 0 || held) return;
    setSpinning(true);
    const t = setTimeout(() => setSpinning(false), 380 + i * 160);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.spinKey]);
  const [stopKey, setStopKey] = useState(0);
  useEffect(() => {
    if (!spinning) setStopKey((k) => k + 1);
  }, [spinning]);
  const blur = useMemo(() => {
    const s = [...ALL_SYMS, ...ALL_SYMS];
    return [...s, ...s];
  }, []);
  const center = visibleSym(c, i);
  const above = r.forced ? null : symAt(c, i, -1);
  const below = r.forced ? null : symAt(c, i, 1);
  return (
    <button
      onClick={onTap}
      className={`relative flex h-36 flex-1 flex-col overflow-hidden rounded-xl bg-gradient-to-b from-zinc-200 via-white to-zinc-200 ring-2 transition ${
        selected ? 'ring-amber-400' : slotTarget ? 'ring-fuchsia-400 glow' : r.locked ? 'ring-sky-400' : 'ring-black/40'
      }`}
    >
      {spinning ? (
        <div className="reel-scroll flex flex-col items-center text-3xl leading-[48px]">
          {blur.map((s, k) => (
            <span key={k}>{SYMBOLS[s].icon}</span>
          ))}
        </div>
      ) : (
        <div key={stopKey} className="reel-stop flex h-full flex-col items-center justify-between py-1">
          <span className="text-2xl opacity-30">{above ? SYMBOLS[above].icon : ''}</span>
          <span className={`text-4xl ${r.forced ? 'drop-shadow-[0_0_8px_rgba(217,70,239,0.9)]' : ''}`}>{SYMBOLS[center].icon}</span>
          <span className="text-2xl opacity-30">{below ? SYMBOLS[below].icon : ''}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-12 -translate-y-1/2 border-y-2 border-amber-400/70 bg-amber-300/10" />
      {r.locked && <span className="absolute right-1 top-1 text-sm">🔒</span>}
      {r.forced && <span className="absolute left-1 top-1 rounded bg-fuchsia-500 px-1 text-[9px] font-bold text-white">FORCED</span>}
    </button>
  );
}

function DieView({ face, rollKey, used, selected, onTap, idx }: {
  face: CombatT['dice'][number]['face']; rollKey: number; used: boolean; selected: boolean; onTap: () => void; idx: number;
}) {
  const rolling = useAnimating(rollKey, 450 + idx * 120);
  const [fake, setFake] = useState(0);
  useEffect(() => {
    if (!rolling) return;
    const t = setInterval(() => setFake((n) => n + 1), 70);
    return () => clearInterval(t);
  }, [rolling]);
  const fakeIcons = ['⚔️', '🛡️', '🪙', '🧪', '✴️', '↕️'];
  return (
    <button
      onClick={onTap}
      disabled={used || rolling}
      className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-white to-zinc-300 text-zinc-900 shadow-lg transition ${
        selected ? 'border-amber-400 -translate-y-2 shadow-amber-400/40' : 'border-zinc-400'
      } ${used ? 'opacity-25 grayscale' : ''} ${rolling ? 'tumble' : ''}`}
    >
      {rolling ? <span className="text-2xl">{fakeIcons[fake % fakeIcons.length]}</span> : <FaceChip face={face} />}
    </button>
  );
}

export function CombatView({ run, dispatch, hitKey }: { run: Run; dispatch: (a: Action) => void; hitKey: number }) {
  const c = run.combat!;
  const [selDie, setSelDie] = useState<number | null>(null);
  const [selReel, setSelReel] = useState<number | null>(null);
  const mods = ascensionMods(run.ascension);
  const intent = intentView(c.enemy.intents[c.enemy.intentIdx], mods.dmgAdd, c.enemy.charged);
  const die = selDie !== null ? c.dice[selDie] : null;
  const slotSym = die && !die.used ? FACE_INFO[die.face.kind].slot : null;
  const enemyHit = useAnimating(hitKey, 300);

  useEffect(() => {
    setSelDie(null);
    setSelReel(null);
  }, [c.rollKey, c.spinKey]);

  const tapReel = (i: number) => {
    if (selDie !== null && slotSym && !c.fired) {
      dispatch({ type: 'slotDie', index: selDie, reel: i });
      setSelDie(null);
      return;
    }
    setSelDie(null);
    setSelReel(selReel === i ? null : i);
  };

  const reel = selReel !== null ? c.reels[selReel] : null;

  return (
    <div className="flex h-full flex-col gap-2 px-3 pb-3">
      {/* Enemy */}
      <div className="panel relative flex items-center gap-3 p-3">
        <div className={`bob text-6xl ${enemyHit ? 'hit' : ''}`} data-fx="enemy">
          {c.enemy.emoji}
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-black text-white">
              {c.enemy.name}
              {c.enemy.kind !== 'normal' && (
                <span className={`ml-1 rounded px-1 text-[10px] uppercase ${c.enemy.kind === 'boss' ? 'bg-rose-600' : 'bg-amber-600'}`}>
                  {c.enemy.kind}
                </span>
              )}
            </span>
            <span className={`rounded-lg px-2 py-0.5 text-xs font-bold text-white ${intent.tone} ${c.enemy.charged ? 'glow' : ''}`}>
              {intent.icon} {intent.text}
            </span>
          </div>
          <Bar value={c.enemy.hp} max={c.enemy.maxHp} color="bg-gradient-to-r from-rose-700 to-rose-500" />
          <div className="flex gap-2 text-xs font-bold">
            {c.enemy.block > 0 && <span className="text-sky-300">🛡️ {c.enemy.block}</span>}
            {c.enemy.poison > 0 && <span className="text-lime-300">☠️ {c.enemy.poison}</span>}
            {c.enemy.charged && <span className="text-amber-300">⚡ x2 next hit</span>}
          </div>
        </div>
      </div>

      {/* Status */}
      <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
        <span title="Edge: Daggers landed. Each 2 Edge adds a hit to the next Dagger Barrage.">🔪 Edge {c.edge}</span>
        <span>🔒 {c.locks}</span>
        <span>↕️ {c.nudges}</span>
        <span>🔄 {c.respins}</span>
        {c.bonusFires > 0 && !c.fired && <span className="text-fuchsia-300">✨ Bonus spin</span>}
        <span className="text-zinc-500">Turn {c.turn}</span>
      </div>

      {/* Reels */}
      <div className="panel flex gap-2 bg-gradient-to-b from-amber-900/40 to-zinc-900 p-2">
        {c.reels.map((_, i) => (
          <ReelView key={i} c={c} i={i} selected={selReel === i} slotTarget={!!slotSym && !c.fired} onTap={() => tapReel(i)} />
        ))}
      </div>

      {/* Context bar */}
      <div className="min-h-[52px]">
        {die && !die.used ? (
          <div className="flex gap-2">
            <button className="btn-gold flex-1 text-sm" onClick={() => { dispatch({ type: 'useDie', index: selDie! }); setSelDie(null); }}>
              Use: {faceText(die.face)}
            </button>
            <div className="flex flex-1 items-center justify-center rounded-xl bg-fuchsia-500/20 px-2 text-center text-xs text-fuchsia-200">
              {slotSym && !c.fired ? <>Tap a reel to force {SYMBOLS[slotSym].icon}</> : 'Cannot slot'}
            </div>
          </div>
        ) : reel && !c.fired ? (
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 text-sm" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: -1 })}>
              ▲ Nudge
            </button>
            <button className="btn-ghost flex-1 text-sm" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: 1 })}>
              ▼ Nudge
            </button>
            <button className="btn-ghost flex-1 text-sm" disabled={!reel.locked && c.locks <= 0} onClick={() => dispatch({ type: 'toggleLock', reel: selReel! })}>
              {reel.locked ? '🔓 Unlock' : '🔒 Lock'}
            </button>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-center text-xs text-zinc-400">
            {c.fired ? 'Use remaining dice, then end your turn.' : 'Tap a die to use or slot it • tap a reel to nudge/lock • FIRE resolves the payline'}
          </div>
        )}
      </div>

      {/* Dice */}
      <div className="flex justify-center gap-3">
        {c.dice.map((d, i) => (
          <DieView key={i} idx={i} face={d.face} rollKey={c.rollKey} used={d.used} selected={selDie === i}
            onTap={() => { setSelReel(null); setSelDie(selDie === i ? null : i); }} />
        ))}
      </div>

      <div className="mt-auto flex gap-2">
        <button className="btn-ghost w-28" disabled={c.fired || c.respins <= 0} onClick={() => dispatch({ type: 'respin' })}>
          🔄 Respin
        </button>
        {c.fired ? (
          <button className="btn-red flex-1 text-lg" onClick={() => dispatch({ type: 'endTurn' })}>End Turn ▶</button>
        ) : (
          <button className="btn-gold glow flex-1 text-lg" onClick={() => dispatch({ type: 'fire' })}>
            🎰 FIRE{c.bonusFires > 0 ? ' AGAIN' : ''}
          </button>
        )}
      </div>
      <div className="text-center text-[10px] text-zinc-500">{c.log[0]}</div>
    </div>
  );
}
