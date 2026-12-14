import { useEffect, useMemo, useState } from 'react';
import { Sprite } from '../art/Sprite';
import { ARCHETYPES, FACE_INFO, SYMBOLS } from '../game/data';
import { ascensionMods, canNudge2, hasNode, intentDamage, playerMult, symAt, visibleSym, type Action } from '../game/engine';
import { fmt, fmtMult } from '../game/format';
import type { Combat as CombatT, Enemy, Intent, Meta, Run, Sym } from '../game/types';
import { SkillHud, TargetPicker } from './Progression';
import { Bar, FaceTile, faceText, useAnimating } from './common';
import { RingRail } from './Rings';
import { sfx } from '../game/sfx';
import type { FxEvent } from '../game/types';

const SPIN_SYMS: Sym[] = ['dagger', 'shield', 'coin', 'poison', 'mult', 'gem', 'seven', 'flame'];

function intentView(i: Intent, e: Enemy, asc: number) {
  const add = ascensionMods(asc).dmgAdd;
  const blk = (v: number) => fmt(Math.round((v + add) * e.blockMul));
  switch (i.type) {
    case 'attack':
      return { sprite: 'dagger', text: `${fmt(intentDamage(e, i.v, asc))}${i.hits > 1 ? `×${i.hits}` : ''}`, color: '#e43b44', label: 'ANGRIFF' };
    case 'block':
      return { sprite: 'shield', text: blk(i.v), color: '#0099db', label: 'BLOCK' };
    case 'attackBlock':
      return { sprite: 'dagger', text: `${fmt(intentDamage(e, i.v, asc))}+${blk(i.b)}`, color: '#7a4bd1', label: 'ANG+BLK' };
    case 'debuff':
      return {
        sprite: i.debuff === 'weak' ? 'fist' : i.debuff === 'jam' ? 'blank' : 'poison',
        text: i.debuff === 'weak' ? `SCHWACH ${i.v}` : i.debuff === 'jam' ? `BLOCKADE ${i.v}` : `GIFT ${i.v}`,
        color: '#68386c',
        label: 'SCHWÄCHUNG',
      };
    case 'charge':
      return { sprite: 'xmult', text: 'x2 NÄCHST', color: '#f77622', label: 'LÄDT AUF' };
    case 'heal':
      return { sprite: 'heart', text: `${i.v}%`, color: '#3e8948', label: 'HEILUNG' };
    case 'steal':
      return { sprite: 'coin', text: `-${i.v}G`, color: '#c7741e', label: 'DIEBSTAHL' };
  }
}

function ReelView({ c, i, selected, slotTarget, onTap, h }: { c: CombatT; i: number; selected: boolean; slotTarget: boolean; onTap: () => void; h: number }) {
  const r = c.reels[i];
  const [spinning, setSpinning] = useState(false);
  const [stopKey, setStopKey] = useState(0);
  const held = r.locked || !!r.forced;
  useEffect(() => {
    if (c.spinKey === 0 || held) return;
    setSpinning(true);
    const t = setTimeout(() => {
      setSpinning(false);
      setStopKey((k) => k + 1);
    }, 300 + i * 140);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.spinKey]);
  const blur = useMemo(() => [...SPIN_SYMS, ...SPIN_SYMS].sort(() => Math.random() - 0.5), []);
  const center = visibleSym(c, i);
  const big = Math.round(h * 0.36);
  const small = Math.round(h * 0.22);
  return (
    <button
      onClick={onTap}
      className="relative flex-1 overflow-hidden"
      style={{
        height: h,
        background: 'linear-gradient(#cfc6b8, #fff8ec 30%, #fff8ec 70%, #cfc6b8)',
        boxShadow: `0 0 0 3px #140c1c, 0 0 0 6px ${selected ? '#fee761' : slotTarget ? '#c050ff' : r.locked ? '#2ce8f5' : '#3a2c55'}`,
      }}
    >
      {spinning ? (
        <div className="reel-scroll flex flex-col items-center" style={{ gap: h * 0.08 }}>
          {[...blur, ...blur].map((s, k) => (
            <Sprite key={k} name={s} size={big} />
          ))}
        </div>
      ) : (
        <div key={stopKey} className="reel-stop flex h-full flex-col items-center justify-between py-1">
          <span className="opacity-30">{!r.forced && <Sprite name={symAt(c, i, -1)} size={small} />}</span>
          <span className={r.forced ? 'glow' : ''}>
            <Sprite name={center} size={big} />
          </span>
          <span className="opacity-30">{!r.forced && <Sprite name={symAt(c, i, 1)} size={small} />}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 border-y-[3px] border-gold/80" style={{ height: big + 12 }} />
      {r.locked && (
        <span className="absolute right-0.5 top-0.5">
          <Sprite name="lock" size={16} />
        </span>
      )}
      {r.forced && <span className="absolute left-0 top-0 bg-violet px-1 font-pixel text-[6px] text-white">ERZWUNGEN</span>}
    </button>
  );
}

function DieView({ face, rollKey, used, selected, onTap, idx }: {
  face: CombatT['dice'][number]['face']; rollKey: number; used: boolean; selected: boolean; onTap: () => void; idx: number;
}) {
  const rolling = useAnimating(rollKey, 420 + idx * 110);
  const [fake, setFake] = useState(0);
  const [landKey, setLandKey] = useState(0);
  useEffect(() => {
    if (!rolling) {
      setLandKey((k) => k + 1);
      return;
    }
    const t = setInterval(() => setFake((n) => n + 1), 60);
    return () => clearInterval(t);
  }, [rolling]);
  const fakes = ['dagger', 'shield', 'coin', 'poison', 'mult', 'gem', 'seven', 'heart'];
  return (
    <button
      onClick={onTap}
      disabled={used || rolling}
      className={`flex h-14 w-14 items-center justify-center transition-transform ${selected ? '-translate-y-1.5' : ''} ${used ? 'opacity-25 grayscale' : ''}`}
      style={{
        background: 'linear-gradient(#ffffff, #d8d2e4)',
        boxShadow: `0 0 0 3px #140c1c, inset 0 -4px 0 0 #a79cbc, 0 5px 0 0 rgba(0,0,0,.45)${selected ? ', 0 0 0 6px #fee761' : ''}`,
      }}
    >
      {rolling ? (
        <span className="tumble">
          <Sprite name={fakes[fake % fakes.length]} size={30} />
        </span>
      ) : (
        <span key={landKey} className="land">
          <FaceTile face={face} size={46} />
        </span>
      )}
    </button>
  );
}

function Chip({ sprite, text, color }: { sprite: string; text: string; color: string }) {
  return (
    <span className="flex items-center gap-1 bg-ink px-1.5 py-0.5 font-pixel text-[8px]" style={{ color }}>
      <Sprite name={sprite} size={12} />
      {text}
    </span>
  );
}

export function CombatView({ run, meta, dispatch, hitKey, ringFx }: { run: Run; meta: Meta; dispatch: (a: Action) => void; hitKey: number; ringFx: FxEvent[] }) {
  const c = run.combat!;
  const e = c.enemy;
  const [selDie, setSelDie] = useState<number | null>(null);
  const [selReel, setSelReel] = useState<number | null>(null);
  const [reelH, setReelH] = useState(150);
  const intent = intentView(e.intents[e.intentIdx], e, run.ascension);
  const die = selDie !== null ? c.dice[selDie] : null;
  const slotSym = die && !die.used ? FACE_INFO[die.face.kind].slot : null;
  const enemyHit = useAnimating(hitKey, 300);
  const pm = playerMult(run, c);

  useEffect(() => {
    const calc = () => setReelH(Math.max(84, Math.min(180, Math.round((window.innerHeight - 250) * 0.95))));
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  useEffect(() => {
    setSelDie(null);
    setSelReel(null);
  }, [c.rollKey, c.spinKey]);
  useEffect(() => {
    if (c.spinKey > 0) sfx.spin();
  }, [c.spinKey]);
  useEffect(() => {
    if (c.rollKey > 0) sfx.roll();
  }, [c.rollKey]);

  const tapReel = (i: number) => {
    if (c.pendingTarget === 'reel') {
      dispatch({ type: 'targetSkill', index: i });
      return;
    }
    if (selDie !== null && slotSym && !c.fired) {
      dispatch({ type: 'slotDie', index: selDie, reel: i });
      setSelDie(null);
      return;
    }
    setSelDie(null);
    setSelReel(selReel === i ? null : i);
  };
  const reel = selReel !== null ? c.reels[selReel] : null;
  const nudge2 = canNudge2(meta, run);
  const freeSpin = (run.talents.freeSpin ?? 0) > 0 && !c.cb.freeSpin;
  const toll = (run.talents.bloodToll ?? 0) > 0 && run.hp > 3;
  const canRespin = !c.fired && (c.respins > 0 || freeSpin || toll);

  return (
    <div className="grid h-full grid-cols-[minmax(170px,1fr)_minmax(280px,1.7fr)_minmax(170px,1fr)] gap-4 px-4 pb-3 pt-2">
      {/* ---------------- LEFT: player & dice tray */}
      <section className="px-panel flex min-h-0 flex-col gap-2 p-2.5">
        <div className="flex items-center gap-2">
          <Sprite name={ARCHETYPES[run.archetype].sprite} tint={(meta.heroMastery[run.archetype]?.lv ?? 1) >= 5 ? 'gold' : null} size={44} />
          <div className="min-w-0 flex-1">
            <div className="font-pixel text-[8px] text-gold">{ARCHETYPES[run.archetype].name.toUpperCase()}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {c.playerBlock > 0 && <Chip sprite="shield" text={fmt(c.playerBlock)} color="#2ce8f5" />}
              {c.playerPoison > 0 && <Chip sprite="poison" text={fmt(c.playerPoison)} color="#b6f05a" />}
              {c.playerWeak > 0 && <Chip sprite="fist" text={`SCHWACH ${c.playerWeak}`} color="#c050ff" />}
            </div>
          </div>
        </div>
        <SkillHud run={run} meta={meta} dispatch={dispatch} />
        <div className="grid grid-cols-3 gap-1 font-pixel text-[7px]">
          <span className="bg-ink px-1 py-1 text-center text-blood" title="Schärfe: je 2 = +1 Hageltreffer">SCHÄRFE {c.edge}</span>
          <span className="bg-ink px-1 py-1 text-center text-[#f77622]" title="Kraft: fester Schaden pro Dolchtreffer">KRAFT {c.power}</span>
          <span className="bg-ink px-1 py-1 text-center text-violet" title="Schadensmultiplikator diesen Zug">{fmtMult(pm)}</span>
        </div>
        <div className="grid grid-cols-2 place-items-center gap-3 py-1">
          {c.dice.map((d, i) => (
            <DieView key={i} idx={i} face={d.face} rollKey={c.rollKey} used={d.used} selected={selDie === i}
              onTap={() => {
                if (c.pendingTarget === 'die') return dispatch({ type: 'targetSkill', index: i });
                setSelReel(null);
                setSelDie(selDie === i ? null : i);
              }} />
          ))}
        </div>
        <div className="mt-auto min-h-[40px] text-[10px] leading-tight text-white/80">
          {c.pendingTarget === 'die' || c.pendingTarget === 'reel' ? (
            <div className="flex flex-col gap-1.5">
              <span className="blink font-pixel text-[7px] text-cyan">ZIEL: {c.pendingTarget === 'die' ? 'WÜRFEL' : 'WALZE'} ANTIPPEN</span>
              <button className="px-btn btn-dark" onClick={() => dispatch({ type: 'targetSkill', index: -1 })}>ABBRECHEN</button>
            </div>
          ) : die && !die.used ? (
            <div className="flex flex-col gap-1.5">
              <span>{FACE_INFO[die.face.kind].desc}</span>
              <button className="px-btn" onClick={() => { dispatch({ type: 'useDie', index: selDie! }); setSelDie(null); }}>
                NUTZE {faceText(die.face)}
              </button>
              {slotSym && !c.fired && <span className="blink font-pixel text-[7px] text-violet">ODER WALZE ANTIPPEN → ERZWINGE {SYMBOLS[slotSym].name.toUpperCase()}</span>}
            </div>
          ) : (
            <span className="text-white/45">Würfel antippen: nutzen oder in eine Walze setzen.</span>
          )}
        </div>
      </section>

      {/* ---------------- CENTER: slot machine */}
      <section className="flex min-h-0 flex-col gap-2">
        <RingRail run={run} dispatch={dispatch} fx={ringFx} compact />
        <div className="relative p-2.5" style={{ background: 'linear-gradient(#e43b44, #9e2835)', boxShadow: '0 0 0 3px #140c1c, inset 0 3px 0 rgba(255,255,255,.3), 0 6px 0 rgba(0,0,0,.4)' }}>
          <div className="mb-1.5 flex items-center justify-between font-pixel text-[8px] text-gold2 text-outline">
            <span>★ REEL ROGUE ★</span>
            <span className="flex gap-3">
              <span title="Halten"><Sprite name="lock" size={12} /> {c.locks}</span>
              <span title="Stupser"><Sprite name="arrows" size={12} /> {c.nudges}</span>
              <span title="Nachdrehs"><Sprite name="clover" size={12} /> {c.respins}</span>
            </span>
          </div>
          <div className="flex gap-2.5 bg-ink p-2">
            {c.reels.map((_, i) => (
              <ReelView key={i} c={c} i={i} h={reelH} selected={selReel === i} slotTarget={!!slotSym && !c.fired} onTap={() => tapReel(i)} />
            ))}
          </div>
          {c.foresight && c.foresight.length > 0 && (
            <div className="mt-1.5 flex items-center gap-2 font-pixel text-[6px] text-cyan">
              <span>VORSCHAU</span>
              {c.foresight.map((pos, k) => (
                <span key={k} className="flex gap-0.5 bg-ink px-1 py-0.5">
                  {k + 1}.{pos.map((p0, i) => <Sprite key={i} name={c.strips[i][p0 % c.strips[i].length]} size={12} />)}
                </span>
              ))}
            </div>
          )}
          {c.bonusFires > 0 && !c.fired && (
            <div className="blink absolute -top-3 left-1/2 -translate-x-1/2 bg-violet px-2 py-1 font-pixel text-[8px] text-white">BONUSDREH!</div>
          )}
        </div>
        <div className="flex min-h-[36px] items-center gap-2">
          {reel && !c.fired ? (
            <>
              {nudge2 && <button className="px-btn btn-dark px-2" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: -2 })}>▲▲</button>}
              <button className="px-btn btn-dark flex-1" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: -1 })}>▲ STUPS</button>
              <button className="px-btn btn-dark flex-1" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: 1 })}>▼ STUPS</button>
              {nudge2 && <button className="px-btn btn-dark px-2" disabled={c.nudges <= 0 || reel.locked || !!reel.forced} onClick={() => dispatch({ type: 'nudge', reel: selReel!, dir: 2 })}>▼▼</button>}
              <button className="px-btn btn-dark flex-1" disabled={!reel.locked && c.locks <= 0} onClick={() => dispatch({ type: 'toggleLock', reel: selReel! })}>{reel.locked ? 'LÖSEN' : 'HALTEN'}</button>
              {hasNode(meta, 'M7') && selReel! < c.reels.length - 1 && !c.tb.swapped && (
                <button className="px-btn btn-dark px-2" onClick={() => { dispatch({ type: 'swapReels', reel: selReel! }); setSelReel(null); }} title="Mit rechter Walze tauschen">⇄</button>
              )}
            </>
          ) : (
            <span className="w-full text-center text-[10px] text-white/45">
              {c.fired ? 'Restwürfel nutzen, dann ZUG ENDE.' : 'Walze antippen: stupsen / halten.'}
            </span>
          )}
        </div>
        <div className="mt-auto flex gap-3">
          <button className="px-btn btn-dark w-32" disabled={!canRespin} onClick={() => dispatch({ type: 'respin' })}>
            {c.respins <= 0 && !freeSpin && toll ? 'DREHEN −3LP' : freeSpin ? 'GRATIS-DREH' : 'NACHDREHEN'}
          </button>
          {c.fired ? (
            <button className="px-btn btn-red flex-1 text-[12px]" onClick={() => dispatch({ type: 'endTurn' })}>ZUG ENDE ▶</button>
          ) : (
            <button className="px-btn glow flex-1 text-[12px]" onClick={() => dispatch({ type: 'fire' })}>{c.bonusFires > 0 ? 'NOCHMAL ' : ''}LOS!</button>
          )}
        </div>
      </section>

      {/* ---------------- RIGHT: enemy & intent */}
      <section className="px-panel flex min-h-0 flex-col items-center gap-2 p-2.5">
        <div className="flex w-full items-center justify-between gap-1">
          <span className="truncate font-pixel text-[8px] text-white">{e.name.toUpperCase()}</span>
          {e.kind !== 'normal' && (
            <span className={`px-1 py-0.5 font-pixel text-[6px] ${e.kind === 'boss' ? 'bg-blood text-white' : 'bg-gold text-ink'}`}>{e.kind.toUpperCase()}</span>
          )}
        </div>
        <div className="relative flex items-center justify-center px-3 py-1.5 font-pixel text-[9px] text-white text-outline" style={{ background: intent.color, boxShadow: '0 0 0 3px #140c1c' }}>
          <span className={`flex items-center gap-1.5 ${e.charged ? 'blink' : ''}`}>
            <Sprite name={intent.sprite} size={16} /> {intent.text}
          </span>
          <span className="absolute -bottom-2 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[6px] border-x-transparent" style={{ borderTopColor: intent.color }} />
        </div>
        <div className={`flex flex-1 items-center justify-center ${enemyHit ? 'hit' : ''}`} data-fx="enemy">
          <span className="bob">
            <Sprite name={e.sprite} tint={e.tint} size={Math.min(132, Math.round(reelH * 0.85))} />
          </span>
        </div>
        <Bar value={e.hp} max={e.maxHp} color="#e43b44" />
        <div className="flex min-h-[18px] flex-wrap justify-center gap-1">
          {e.block > 0 && <Chip sprite="shield" text={fmt(e.block)} color="#2ce8f5" />}
          {e.poison > 0 && <Chip sprite="poison" text={fmt(e.poison)} color="#b6f05a" />}
          {e.bleed > 0 && <Chip sprite="bleed" text={fmt(e.bleed)} color="#ff6b97" />}
          {(e.chill ?? 0) > 0 && <Chip sprite="ice" text={`${e.chill}`} color="#2ce8f5" />}
          {e.charged && <Chip sprite="xmult" text="x2" color="#f77622" />}
          {(e.frozen ?? 0) > 0 && <Chip sprite="ice" text="EINGEFROREN" color="#ffffff" />}
        </div>
      </section>
      <TargetPicker run={run} dispatch={dispatch} />
    </div>
  );
}
