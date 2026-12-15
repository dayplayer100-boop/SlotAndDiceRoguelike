import { useEffect, useMemo, useRef, useState, type Dispatch } from 'react';
import { Glyph } from '../art/icons';
import { COMBOS, SYMBOLS } from '../game/data';
import { actOf, FINAL_LEVEL, LEVEL_NAMES, posInAct, type Action } from '../game/engine';
import { fmt, fmtMult } from '../game/format';
import { comboBase, findCombo } from '../game/score';
import { sfx } from '../game/sfx';
import type { Run, ScoreStep, Sym, Tile } from '../game/types';
import { Bar, Gold, RingChip, Title, useCountUp } from './common';
import { comboInfo, hold, symInfo } from './Info';

/** Bis wann Effekte (Sounds, Wackeln) auf das Ende der Wertungs-Animation warten. */
export const fx = { holdUntil: 0 };

export function levelTitle(run: Run) {
  return run.level > FINAL_LEVEL ? `Endlos ${run.level - FINAL_LEVEL}` : `Ebene ${run.level}/${FINAL_LEVEL}`;
}

function Sparks({ n = 26 }: { n?: number }) {
  const parts = useMemo(
    () => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const d = 50 + Math.random() * 90;
      return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.7 - 20, c: ['#d9f08a', '#9bbc0f', '#8bac0f', '#ffffff'][i % 4], delay: Math.random() * 120 };
    }),
    [n],
  );
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-30">
      {parts.map((p, i) => (
        <span key={i} className="spark" style={{ background: p.c, animationDelay: `${p.delay}ms`, ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px` }} />
      ))}
    </div>
  );
}

const ALL: Sym[] = ['cherry', 'lemon', 'bell', 'bar', 'seven', 'clover', 'coin', 'gem', 'star', 'heart', 'bomb', 'skull', 'wild'];
const ORDER = Object.keys(SYMBOLS) as Sym[];

/** Ein Symbol der Hand: dreht beim Austeilen kurz wie eine Walze und rastet ein. */
function HandTile({ tile, order, selected, scoring, onTap, level }: {
  tile: Tile; order: number; selected: boolean; scoring: boolean; onTap: () => void; level?: number;
}) {
  const [spin, setSpin] = useState<Sym | null>(ALL[order % ALL.length]);
  useEffect(() => {
    let k = order;
    const iv = setInterval(() => setSpin(ALL[(k += 5) % ALL.length]), 55);
    const t = setTimeout(() => {
      clearInterval(iv);
      setSpin(null);
      sfx.tick(order % 5);
    }, 260 + order * 75);
    return () => {
      clearInterval(iv);
      clearTimeout(t);
    };
  }, []);
  return (
    <button
      className={`lcd relative aspect-[4/5] min-w-0 flex-1 rounded-xl transition-transform duration-150 ${selected ? '-translate-y-3 chain-glow' : ''} ${spin ? '' : 'pop'}`}
      style={{ maxWidth: 64 }}
      onClick={() => !spin && onTap()}
      {...hold(() => symInfo(tile.sym, level))}
    >
      <span className={`absolute inset-0 flex items-center justify-center ${spin ? 'blur-[1px] opacity-70' : ''}`}>
        <Glyph name={spin ?? tile.sym} size="78%" />
      </span>
      {!spin && !!level && <span className="absolute -right-1 -top-1 rounded-full bg-gb0 px-1 text-[8px] font-extrabold text-gbx">+{level}</span>}
      {selected && scoring && <span className="absolute -bottom-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-gbx shadow-[0_0_6px_#d9f08a]" />}
    </button>
  );
}

export function PlayView({ run, dispatch, onMenu }: { run: Run; dispatch: Dispatch<Action>; onMenu: () => void }) {
  const p = run.play!;
  const last = p.last;

  // ---------------------------------------------------------------- Wertungs-Abfolge
  const [shown, setShown] = useState(() => p.playsUsed);
  const [k, setK] = useState(-1);
  const animating = !!last && shown !== p.playsUsed;
  const steps: ScoreStep[] = last?.steps ?? [];
  useEffect(() => {
    if (!animating || !last) return;
    const ms = Math.round(Math.max(170, Math.min(380, 3000 / Math.max(1, steps.length))));
    const t0 = 420;
    const end = t0 + steps.length * ms + 1100;
    fx.holdUntil = Date.now() + end - 300;
    setK(-1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let rings = 0;
    steps.forEach((s, j) => timers.push(setTimeout(() => {
      setK(j);
      if (s.kind === 'ring') sfx.ring(rings++);
      else if (s.kind === 'info') sfx.coin();
      else if (s.kind === 'combo') sfx.combo();
      else sfx.step(j);
    }, t0 + j * ms)));
    timers.push(setTimeout(() => {
      setK(steps.length);
      sfx.total(last.total >= p.target - (p.score - last.total));
    }, t0 + steps.length * ms + 120));
    timers.push(setTimeout(() => setShown(p.playsUsed), end));
    return () => timers.forEach(clearTimeout);
  }, [animating, p.playsUsed]);
  useEffect(() => {
    if (!last) setShown(p.playsUsed);
  }, [last, p.playsUsed]);
  const skip = () => {
    if (!animating) return;
    fx.holdUntil = 0;
    setShown(p.playsUsed);
  };

  const cur = animating && k >= 0 && k < steps.length ? steps[k] : null;
  const totalPhase = animating && k >= steps.length;
  const showP = animating ? (cur ? cur.p : totalPhase ? last!.points : 0) : (last?.points ?? 0);
  const showM = animating ? (cur ? cur.m : totalPhase ? last!.mult : 1) : (last?.mult ?? 1);
  const showT = animating ? (totalPhase ? last!.total : null) : (last?.total ?? null);
  const scoreTarget = animating && !totalPhase && last ? p.score - last.total : p.score;
  const score = useCountUp(scoreTarget, 650);
  const pVal = useCountUp(showP, 220);
  const ringActive = cur?.kind === 'ring' ? cur.index : -1;
  const hitTile = cur?.kind === 'sym' ? cur.tile : -1;

  // ---------------------------------------------------------------- Hand & Auswahl
  const [sel, setSel] = useState<string[]>([]);
  const [sorted, setSorted] = useState(true);
  const stable = useRef<Set<string>>(new Set());
  if (!animating) stable.current = new Set(p.hand.map((t) => t.id));
  useEffect(() => setSel([]), [p.dealKey]);
  const visible = (animating ? p.hand.filter((t) => stable.current.has(t.id)) : p.hand);
  const hand = sorted ? [...visible].sort((a, b) => ORDER.indexOf(a.sym) - ORDER.indexOf(b.sym)) : visible;
  const selTiles = sel.map((id) => p.hand.find((t) => t.id === id)).filter((t): t is Tile => !!t);
  const preview = selTiles.length ? findCombo(selTiles.map((t) => (t.sym === p.rule?.sym ? 'blank' : t.sym === 'blank' && run.relics.includes('blackHole') ? 'wild' : t.sym))) : null;
  const previewBase = preview ? comboBase(preview.combo, run.comboLv[preview.combo] ?? 0) : null;
  const toggle = (id: string) => {
    sfx.click();
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 5 ? s : [...s, id]));
  };
  const canAct = run.screen === 'play' && !animating && p.plays > 0;
  const doPlay = () => {
    if (!canAct || !sel.length) return;
    dispatch({ type: 'playHand', ids: sel });
  };
  const doRedraw = () => {
    if (!canAct || !sel.length || p.redraws <= 0) return;
    sfx.spin();
    dispatch({ type: 'redraw', ids: sel });
  };

  // ---------------------------------------------------------------- Ebenen-Banner
  const [intro, setIntro] = useState(p.playsUsed === 0);
  useEffect(() => {
    if (p.playsUsed > 0) return;
    setIntro(true);
    const t = setTimeout(() => setIntro(false), 1900);
    return () => clearTimeout(t);
  }, [run.level]);

  const overlay = !animating ? run.screen : 'play';
  const playsTotal = p.plays + p.playsUsed;
  const pos = posInAct(run.level);
  const comboName = cur?.kind === 'combo' ? COMBOS[cur.combo].name : last && animating && k >= 0 ? COMBOS[last.combo].name : null;

  return (
    <div className="relative flex h-full flex-col gap-2 px-3 pb-2" onPointerDownCapture={skip}>
      <div className="flex min-h-0 flex-1 gap-3">
        {/* ------------------------------------------------ Ebene / Ziel */}
        <aside className="panel flex w-[176px] shrink-0 flex-col gap-1.5 p-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gb2">Akt {actOf(run.level)} · {levelTitle(run)}</span>
          <div className="flex gap-1">
            {[1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < pos ? 'bg-gb2' : i === pos ? 'bg-gbx shadow-[0_0_8px_#d9f08a]' : 'bg-gb0'}`} />)}
          </div>
          <div className="text-[15px] font-extrabold leading-tight text-gbx">{LEVEL_NAMES[pos - 1]}</div>
          {p.rule && (
            <div className="rounded-lg bg-gb0/80 px-2 py-1 text-[10px] leading-snug" {...hold(() => ({ title: p.rule!.name, sub: 'Boss-Regel', desc: p.rule!.desc }))}>
              <b className="text-gbx">☠ {p.rule.name}</b>
              <span className="block text-gb3">{p.rule.desc}</span>
              {p.rule.sym && (
                <span className="mt-0.5 flex items-center gap-1 font-bold text-gbx">
                  <span className="lcd inline-flex rounded-md p-[1px]"><Glyph name={p.rule.sym} size={16} /></span>{SYMBOLS[p.rule.sym].name}
                </span>
              )}
            </div>
          )}
          <div className="mt-auto flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase text-gb2">Ziel</span>
            <span className="num text-[15px] text-gb3">{fmt(p.target)}</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase text-gb2">Punkte</span>
            <span className={`num text-[22px] leading-none text-gbx text-glow ${totalPhase ? 'bump' : ''}`}>{fmt(Math.round(score))}</span>
          </div>
          <Bar value={score} max={p.target} h={9} />
          <Pips label="Züge" n={p.plays} total={playsTotal} />
          <Pips label="Neu-Drehs" n={p.redraws} total={Math.max(p.redraws, 3)} small />
        </aside>

        {/* ------------------------------------------------ Bühne + Automat */}
        <section className="relative flex min-w-0 flex-1 flex-col items-stretch gap-2">
          <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl bg-gb0/35" style={{ boxShadow: 'inset 0 0 0 1.5px rgba(155,188,15,.15)' }}>
            {animating && last ? (
              <>
                {comboName && (
                  <div key={comboName} className="pop mb-8 rounded-xl bg-gbx px-4 py-1 text-[17px] font-black uppercase tracking-wide text-gb0 shadow-[0_0_24px_rgba(217,240,138,.7)]">
                    {comboName}{(run.comboLv[last.combo] ?? 0) > 0 && <span className="ml-1.5 text-[11px]">St. {run.comboLv[last.combo]! + 1}</span>}
                  </div>
                )}
                <div className="flex gap-2">
                  {last.played.map((t, i) => {
                    const scores = last.scoring.includes(i);
                    const st = cur?.kind === 'sym' && cur.tile === i ? cur : null;
                    return (
                      <div key={t.id} className={`relative transition-opacity ${scores ? '' : 'opacity-35'}`}>
                        <span
                          key={hitTile === i ? `h${k}` : 'n'}
                          className={`lcd card-in flex h-[54px] w-[48px] items-center justify-center rounded-xl ${hitTile === i ? 'cell-hit' : ''}`}
                          style={{ animationDelay: hitTile === i ? undefined : `${i * 60}ms`, boxShadow: hitTile === i ? '0 0 0 2.5px #0f380f, 0 0 18px rgba(217,240,138,.9)' : undefined }}
                        >
                          <Glyph name={t.sym} size={38} />
                        </span>
                        {st && (
                          <div key={`f${k}`} className="float-up bottom-full left-1/2 z-10 mb-1 rounded-lg bg-gb0 px-2 py-0.5 text-center text-[13px] font-black text-gbx text-glow">
                            {st.points !== 0 && <span>{st.points > 0 ? '+' : ''}{st.points}</span>}
                            {st.text && <span className="block text-[10px]">{st.text}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {cur?.kind === 'info' && (
                  <div key={`i${k}`} className="pop absolute inset-x-0 top-[40%] z-20 text-center">
                    <span className="rounded-xl bg-gbx px-4 py-1.5 text-[20px] font-black text-gb0 shadow-[0_0_30px_#d9f08a]">{cur.text}</span>
                  </div>
                )}
                {totalPhase && (last.jackpot || p.score >= p.target) && <Sparks />}
              </>
            ) : preview && previewBase ? (
              <button className="fade-in flex flex-col items-center gap-0.5" {...hold(() => comboInfo(preview.combo, run.comboLv[preview.combo] ?? 0))}>
                <span className="text-[19px] font-black uppercase tracking-wide text-gbx text-glow">{COMBOS[preview.combo].name}</span>
                <span className="text-[11px] font-semibold text-gb2">
                  Stufe {(run.comboLv[preview.combo] ?? 0) + 1} · <b className="num text-gb3">{previewBase.p}</b> Punkte × <b className="num text-gb3">{previewBase.m}</b> Multi
                </span>
                <span className="text-[10px] text-gb2">{preview.scoring.length} von {selTiles.length} Symbolen zählen</span>
              </button>
            ) : (
              <span className="px-4 text-center text-[12px] text-gb2">
                {p.hand.length ? 'Wähle bis zu 5 Symbole: Paar, Drilling, Volles Haus … – dann Spielen. Schwache Symbole neu drehen.' : '…'}
              </span>
            )}
          </div>

          <div className="relative rounded-[18px] p-2" style={{ background: 'linear-gradient(180deg,#3a713a,#1d4a1d)', boxShadow: '0 10px 26px rgba(0,0,0,.45), inset 0 1px 0 rgba(217,240,138,.25), inset 0 0 0 2px #0f380f' }}>
            <div className="flex items-end justify-center gap-1.5 pt-3">
              {hand.map((t, i) => (
                <HandTile key={t.id} tile={t} order={i} selected={sel.includes(t.id)} scoring={!!preview && preview.scoring.includes(selTiles.findIndex((x) => x.id === t.id))} onTap={() => canAct && toggle(t.id)} level={run.symLevels[t.sym]} />
              ))}
              {Array.from({ length: Math.max(0, p.handSize - hand.length) }, (_, i) => (
                <span key={`e${i}`} className="aspect-[4/5] min-w-0 flex-1 rounded-xl border border-dashed border-gb1" style={{ maxWidth: 64 }} />
              ))}
            </div>
            <button className="absolute right-2 top-1 text-[9px] font-bold uppercase text-gb2" onClick={() => setSorted(!sorted)}>{sorted ? 'sortiert' : 'unsortiert'} ⇅</button>
            <span className="absolute left-2 top-1 text-[9px] font-bold uppercase text-gb2">Stapel {p.deck.length}</span>
          </div>
        </section>

        {/* ------------------------------------------------ Wertung + Knöpfe */}
        <aside className="flex w-[118px] shrink-0 flex-col items-stretch justify-center gap-1.5">
          <ScoreBox label="Punkte" value={fmt(Math.round(pVal))} bump={k} />
          <ScoreBox label="× Multi" value={fmtMult(showM).slice(1)} bump={k} strong />
          <div className={`flex items-center justify-between rounded-xl px-2.5 py-1 ${showT !== null ? 'lcd' : 'bg-gb0/60'} ${totalPhase ? 'pop shine' : ''}`}>
            <span className={`text-[9px] font-bold uppercase ${showT !== null ? 'text-gb1' : 'text-gb2'}`}>= Gesamt</span>
            <span className="num text-[17px] leading-none">{showT !== null ? fmt(showT) : '–'}</span>
          </div>
          <button
            className={`px-btn mx-auto mt-1 flex aspect-square w-[88px] flex-col items-center justify-center rounded-full text-[15px] ${canAct && sel.length ? 'glow' : ''}`}
            disabled={!canAct || !sel.length}
            onClick={doPlay}
          >
            Spielen
            <span className="num text-[10px] opacity-70">{p.plays} Züge</span>
          </button>
          <button className="px-btn btn-dark py-2 text-[11px]" disabled={!canAct || !sel.length || p.redraws <= 0} onClick={doRedraw}>
            Neu drehen · {p.redraws}
          </button>
        </aside>
      </div>

      <RingRail run={run} active={ringActive} text={cur?.kind === 'ring' ? cur.text : undefined} stepKey={k} />

      {intro && overlay === 'play' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="pop panel-solid px-8 py-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-gb2">Akt {actOf(run.level)} · {levelTitle(run)}</div>
            <Title className="text-[24px]">{LEVEL_NAMES[pos - 1]}</Title>
            <div className="text-[13px] font-semibold text-gb3">Ziel: <b className="num text-gbx">{fmt(p.target)}</b> Punkte in {p.plays} Zügen</div>
            {p.rule && <div className="mt-1 text-[12px] font-bold text-gbx">☠ {p.rule.name}: <span className="font-medium text-gb3">{p.rule.desc}</span></div>}
          </div>
        </div>
      )}
      {overlay === 'cleared' && run.payout && <ClearedPanel run={run} dispatch={dispatch} />}
      {overlay === 'gameover' && run.summary && <SummaryPanel run={run} onMenu={onMenu} dispatch={dispatch} />}
    </div>
  );
}

function Pips({ label, n, total, small }: { label: string; n: number; total: number; small?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-bold uppercase text-gb2">{label}</span>
      <span className="flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`${small ? 'h-2 w-2' : 'h-3 w-3'} rounded-full transition-all duration-300 ${i < n ? 'bg-gbx shadow-[0_0_6px_#d9f08a]' : 'bg-gb0 ring-1 ring-gb1'}`} />
        ))}
      </span>
    </div>
  );
}

function ScoreBox({ label, value, bump, strong }: { label: string; value: string; bump: number; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-xl px-2.5 py-1 ${strong ? 'bg-gb2 text-gb0' : 'bg-gb1 text-gbx'}`} style={{ boxShadow: 'inset 0 0 0 1.5px rgba(15,56,15,.5)' }}>
      <span className="text-[9px] font-bold uppercase opacity-75">{label}</span>
      <span key={`${value}:${bump}`} className="num bump text-[17px] leading-none">{value}</span>
    </div>
  );
}


export function RingRail({ run, active = -1, text, stepKey = 0, onPick, selected }: {
  run: Run; active?: number; text?: string; stepKey?: number; onPick?: (i: number) => void; selected?: number;
}) {
  const locked = run.play?.rule?.id === 'ringLock' && run.screen === 'play';
  return (
    <div className="panel flex shrink-0 items-center gap-2 px-2 py-1.5">
      <span className="w-9 text-[9px] font-bold uppercase leading-tight text-gb2">Ringe {run.rings.length}/{run.ringSlots}</span>
      <div className="scroll-thin flex min-w-0 flex-1 gap-1.5 overflow-x-auto overflow-y-visible py-1">
        {Array.from({ length: run.ringSlots }, (_, i) => {
          const r = run.rings[i];
          if (!r) return <span key={`e${i}`} className="h-[46px] w-[62px] shrink-0 rounded-[11px] border border-dashed border-gb1" />;
          return (
            <div key={r.uid} className="relative">
              <RingChip ring={r} active={active === i || selected === i} dim={locked && i === 0} onClick={onPick ? () => onPick(i) : undefined} />
              {active === i && text && (
                <div key={stepKey} className="float-up bottom-full left-1/2 z-20 mb-1 rounded-lg bg-gbx px-2 py-0.5 text-[12px] font-black text-gb0">{text}</div>
              )}
            </div>
          );
        })}
      </div>
      <Gold n={run.gold} className="text-[13px] text-gbx" />
    </div>
  );
}

function ClearedPanel({ run, dispatch }: { run: Run; dispatch: Dispatch<Action> }) {
  const pay = run.payout!;
  const rows: [string, number][] = [['Ebene geschafft', pay.base], [`Züge übrig (${pay.spins})`, pay.spins], ['Zinsen (je 5 Gold)', pay.interest]];
  return (
    <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-gbk/60">
      <Sparks n={34} />
      <div className="panel-solid slide-up flex w-[340px] flex-col gap-2 p-4">
        <Title className="text-center text-[20px]">Ebene geschafft!</Title>
        <div className="text-center text-[12px] text-gb2">{fmt(run.play!.score)} / {fmt(run.play!.target)} Punkte</div>
        {rows.map(([l, v], i) => (
          <div key={l} className="card-in flex justify-between rounded-lg bg-gb0/60 px-3 py-1.5 text-[13px]" style={{ animationDelay: `${120 + i * 120}ms` }}>
            <span>{l}</span>
            <b className="num text-gbx">+{v}</b>
          </div>
        ))}
        <button className="px-btn shine glow mt-1 text-[14px]" onClick={() => dispatch({ type: 'collect' })}>
          {pay.total} Gold kassieren
        </button>
      </div>
    </div>
  );
}

const RESULT_TEXT = {
  gameover: 'Ziel verfehlt',
  abandoned: 'Lauf aufgegeben',
  victory: 'Automat geknackt!',
  cashout: 'Ausgezahlt!',
} as const;

export function SummaryPanel({ run, onMenu, dispatch }: { run: Run; onMenu: () => void; dispatch: Dispatch<Action> }) {
  const sm = run.summary!;
  const st = run.stats;
  const rows: [string, string][] = [
    ['Erreicht', levelTitle(run)],
    ['Bester Dreh', fmt(st.bestSpin)],
    ['Höchster Multi', fmtMult(st.bestMult)],
    ['Jackpots', String(st.jackpots)],
    ['Gold verdient', fmt(st.goldEarned)],
  ];
  return (
    <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-gbk/70">
      {(sm.result === 'victory' || sm.result === 'cashout') && <Sparks n={40} />}
      <div className="panel-solid slide-up flex w-[380px] flex-col gap-2 p-4">
        <Title className="text-center text-[22px]">{RESULT_TEXT[sm.result]}</Title>
        <div className="grid grid-cols-2 gap-1.5">
          {rows.map(([l, v]) => (
            <div key={l} className="flex flex-col rounded-lg bg-gb0/60 px-2.5 py-1">
              <span className="text-[9px] font-bold uppercase text-gb2">{l}</span>
              <span className="num text-[14px] text-gbx">{v}</span>
            </div>
          ))}
          <div className="lcd flex flex-col rounded-lg px-2.5 py-1">
            <span className="text-[9px] font-bold uppercase text-gb1">Splitter</span>
            <span className="num flex items-center gap-1 text-[16px]"><Glyph name="shard" size={16} />+{sm.shards}</span>
          </div>
        </div>
        <button className="px-btn glow mt-1 text-[14px]" onClick={() => { dispatch({ type: 'toMenu' }); onMenu(); }}>Zum Menü</button>
      </div>
    </div>
  );
}
