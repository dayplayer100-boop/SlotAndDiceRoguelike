import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch } from 'react';
import { Glyph } from '../art/icons';
import { LINE_ORDER, LINES, SYMBOLS } from '../game/data';
import { actOf, FINAL_LEVEL, LEVEL_NAMES, posInAct, type Action } from '../game/engine';
import { fmt, fmtMult } from '../game/format';
import { sfx } from '../game/sfx';
import type { Run, ScoreStep } from '../game/types';
import { Bar, Gold, LineIcon, RingChip, Title, useCountUp } from './common';
import { hold, reelInfo } from './Info';

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Bis wann Effekte (Sounds, Wackeln) auf das Ende der Wertungs-Animation warten. */
export const fx = { holdUntil: 0 };

interface ReelAnim {
  pos: number;
  mode: 'idle' | 'spin' | 'snap';
  v: number;
  from: number;
  to: number;
  t0: number;
  dur: number;
}

const easeOutBack = (k: number) => {
  const c = 1.9;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};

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

export function PlayView({ run, dispatch, onMenu }: { run: Run; dispatch: Dispatch<Action>; onMenu: () => void }) {
  const p = run.play!;
  const n = p.strips.length;
  const last = p.last;

  // ---------------------------------------------------------------- Walzen-Animation
  const anims = useRef<ReelAnim[]>([]);
  const cols = useRef<(HTMLDivElement | null)[]>([]);
  const wins = useRef<(HTMLDivElement | null)[]>([]);
  const strips = useRef(p.strips);
  strips.current = p.strips;
  const speed = useRef(p.speed);
  speed.current = p.speed;
  const cell = useRef(56);

  useLayoutEffect(() => {
    const now = performance.now();
    p.strips.forEach((st, i) => {
      const L = st.length;
      const stop = p.stops[i];
      const a = (anims.current[i] ??= { pos: stop ?? 0, mode: 'idle', v: 0, from: 0, to: 0, t0: 0, dur: 0 });
      if (p.spinning && stop === null) {
        if (a.mode !== 'spin') {
          a.mode = 'spin';
          a.v = 0;
        }
        return;
      }
      if (stop === null) return;
      if (a.mode === 'spin') {
        const d = mod(stop - a.pos + 0.5, L) - 0.5;
        Object.assign(a, { mode: 'snap', from: a.pos, to: a.pos + d, t0: now, dur: 280 + Math.abs(d) * 40 });
      } else if (a.mode === 'snap') {
        if (mod(Math.round(a.to), L) !== stop) a.to += mod(stop - a.to + L / 2, L) - L / 2;
      } else if (mod(Math.round(a.pos), L) !== stop) {
        a.pos = stop;
      }
    });
    anims.current.length = p.strips.length;
  }, [p.spinKey, p.spinning, p.stops.join(','), p.strips.map((s) => s.length).join(','), run.level]);

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    const ro = new ResizeObserver(() => {
      const h = wins.current[0]?.clientHeight;
      if (h) cell.current = h / 3;
    });
    if (wins.current[0]) ro.observe(wins.current[0]);
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000);
      prev = t;
      anims.current.forEach((a, i) => {
        const el = cols.current[i];
        const st = strips.current[i];
        if (!a || !el || !st) return;
        if (a.mode === 'spin') {
          a.v = Math.min(speed.current, a.v + speed.current * dt * 4);
          a.pos += a.v * dt;
        } else if (a.mode === 'snap') {
          const k = Math.min(1, (t - a.t0) / a.dur);
          a.pos = a.from + (a.to - a.from) * easeOutBack(k);
          if (k >= 1) {
            a.mode = 'idle';
            a.pos = a.to;
            const w = wins.current[i];
            if (w) {
              w.classList.remove('reel-stopped');
              void w.offsetWidth;
              w.classList.add('reel-stopped');
            }
          }
        }
        const L = st.length;
        const jf = 2 * L - mod(a.pos, L);
        el.style.transform = `translate3d(0, ${((1 - jf) * cell.current).toFixed(2)}px, 0)`;
        el.style.filter = a.mode === 'spin' && a.v > 1.5 ? 'blur(0.7px)' : '';
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [n]);

  const stopReel = (i: number) => {
    if (!p.spinning || p.stops[i] !== null) return;
    const a = anims.current[i];
    if (!a || a.mode !== 'spin') return;
    const L = p.strips[i].length;
    const target = Math.round(a.pos + 0.25);
    Object.assign(a, { mode: 'snap', from: a.pos, to: target, t0: performance.now(), dur: 300 });
    sfx.tick(i);
    navigator.vibrate?.(12);
    dispatch({ type: 'stopReel', reel: i, pos: mod(target, L) });
  };
  const nextReel = p.stops.findIndex((v) => v === null);

  // ---------------------------------------------------------------- Wertungs-Abfolge
  const [shown, setShown] = useState(() => (p.spinning ? -1 : p.spinKey));
  const [k, setK] = useState(-1);
  const animating = !!last && !p.spinning && shown !== p.spinKey;
  const steps: ScoreStep[] = last?.steps ?? [];
  useEffect(() => {
    if (!animating || !last) return;
    const ms = Math.round(Math.max(120, Math.min(400, 3200 / Math.max(1, steps.length))));
    const t0 = 280;
    const end = t0 + steps.length * ms + 1150;
    fx.holdUntil = Date.now() + end - 300;
    setK(-1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    let rings = 0;
    steps.forEach((s, j) => timers.push(setTimeout(() => {
      setK(j);
      if (s.kind === 'ring') sfx.ring(rings++);
      else if (s.kind === 'info') sfx.coin();
      else if (s.kind === 'line') sfx.total(false);
      else sfx.step(j);
    }, t0 + j * ms)));
    timers.push(setTimeout(() => {
      setK(steps.length);
      sfx.total(last.total >= p.target - (p.score - last.total));
    }, t0 + steps.length * ms + 120));
    timers.push(setTimeout(() => setShown(p.spinKey), end));
    return () => timers.forEach(clearTimeout);
  }, [animating, p.spinKey]);
  const skip = () => {
    if (!animating) return;
    fx.holdUntil = 0;
    setShown(p.spinKey);
  };

  const cur = animating && k >= 0 && k < steps.length ? steps[k] : null;
  const totalPhase = animating && k >= steps.length;
  const showP = animating ? (cur ? cur.p : totalPhase ? last!.points : 0) : (last?.points ?? 0);
  const showM = animating ? (cur ? cur.m : totalPhase ? last!.mult : 1) : (last?.mult ?? 1);
  const doneSum = animating && last ? steps.slice(0, Math.max(0, k + 1)).reduce((a, st) => a + (st.kind === 'line' ? st.total : 0), 0) : 0;
  const showT = animating ? (totalPhase ? last!.total : doneSum > 0 ? doneSum : null) : (last?.total ?? null);
  const curLine = cur && cur.ln !== undefined ? last?.lines?.[cur.ln] : undefined;
  const scoreTarget = animating && !totalPhase && last ? p.score - last.total : p.score;
  const score = useCountUp(scoreTarget, 650);
  const pVal = useCountUp(showP, 220);
  const lineReels = new Set<number>();
  let chainRange: [number, number] | null = null;
  if (cur?.kind === 'sym') lineReels.add(cur.reel);
  if (cur?.kind === 'chain') {
    chainRange = [cur.from, cur.to];
    for (let i = cur.from; i <= cur.to; i++) lineReels.add(i);
  }
  const ringActive = cur?.kind === 'ring' ? cur.index : -1;

  // ---------------------------------------------------------------- Ebenen-Banner
  const [intro, setIntro] = useState(p.spinsUsed === 0 && !p.spinning);
  useEffect(() => {
    if (p.spinsUsed > 0) return;
    setIntro(true);
    const t = setTimeout(() => setIntro(false), 1900);
    return () => clearTimeout(t);
  }, [run.level]);

  const overlay = !animating && !p.spinning ? run.screen : 'play';
  const canSpin = run.screen === 'play' && !p.spinning && !animating && p.spinsLeft > 0;
  const spinsTotal = p.spinsLeft + p.spinsUsed;
  const pos = posInAct(run.level);

  return (
    <div className="relative flex h-full flex-col gap-2 px-3 pb-2" onPointerDownCapture={skip}>
      <div className="flex min-h-0 flex-1 gap-3">
        {/* ------------------------------------------------ Ebene / Ziel */}
        <aside className="panel flex w-[176px] shrink-0 flex-col gap-1.5 p-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gb2">Akt {actOf(run.level)} · {levelTitle(run)}</span>
          </div>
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
          <div className="flex flex-wrap items-center gap-1" {...hold(() => ({ title: 'Gewinnlinien', sub: `${run.lines.length} von ${LINE_ORDER.length}`, desc: <>{run.lines.map((l) => LINES[l].name).join(' · ')}<br /><span className="text-gb2">Jede Linie wird einzeln gewertet (mit allen Ringen), die Ergebnisse werden addiert. Mehr Linien und Walzen gibt es im Laden.</span></> }))}>
            <span className="text-[10px] font-bold uppercase text-gb2">Linien</span>
            {run.lines.map((l) => <LineIcon key={l} rows={LINES[l].rows(n)} />)}
          </div>
          <div className="mt-auto flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase text-gb2">Ziel</span>
            <span className="num text-[15px] text-gb3">{fmt(p.target)}</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] font-bold uppercase text-gb2">Punkte</span>
            <span className={`num text-[22px] leading-none text-gbx text-glow ${totalPhase ? 'bump' : ''}`}>{fmt(Math.round(score))}</span>
          </div>
          <Bar value={score} max={p.target} h={9} />
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-gb2">Drehs</span>
            <span className="flex gap-1">
              {Array.from({ length: spinsTotal }, (_, i) => (
                <span key={i} className={`h-3 w-3 rounded-full transition-all duration-300 ${i < p.spinsLeft ? 'bg-gbx shadow-[0_0_6px_#d9f08a]' : 'bg-gb0 ring-1 ring-gb1'}`} />
              ))}
            </span>
          </div>
        </aside>

        {/* ------------------------------------------------ Automat */}
        <section className="flex min-w-0 flex-1 flex-col items-center justify-center">
          <div className="relative rounded-[20px] p-2.5" style={{ background: 'linear-gradient(180deg,#3a713a,#1d4a1d)', boxShadow: '0 10px 26px rgba(0,0,0,.45), inset 0 1px 0 rgba(217,240,138,.25), inset 0 0 0 2px #0f380f' }}>
            <div className="flex gap-2" style={{ ['--cell' as string]: 'clamp(40px, calc((100dvh - 156px) / 3), 96px)' }}>
              {p.strips.map((st, i) => {
                const spinningReel = p.spinning && p.stops[i] === null;
                const hit = lineReels.has(i);
                const inChain = chainRange && i >= chainRange[0] && i <= chainRange[1];
                const sym = curLine?.line[i];
                const row = curLine?.rows[i] ?? 1;
                return (
                  <div key={i} className="relative">
                    <div
                      ref={(el) => { wins.current[i] = el; }}
                      className={`reel-win lcd ${spinningReel ? 'cursor-pointer' : ''} ${inChain ? 'chain-glow' : ''}`}
                      style={{ width: 'calc(var(--cell) * 1.12)', height: 'calc(var(--cell) * 3)' }}
                      {...(p.spinning ? { onPointerDown: () => stopReel(i) } : hold(() => reelInfo(run.reels[i]?.strip ?? st, i + 1, run.symLevels)))}
                    >
                      <div className="reel-col" ref={(el) => { cols.current[i] = el; }}>
                        {Array.from({ length: 2 * st.length + 3 }, (_, j) => (
                          <div key={j} className="flex items-center justify-center" style={{ height: 'var(--cell)' }}>
                            <Glyph name={st[mod(-j, st.length)]} size="72%" />
                          </div>
                        ))}
                      </div>
                      <div className="payline" />
                      {curLine && !hit && (
                        <div className="pointer-events-none absolute inset-x-[5%] z-[4] rounded-xl border-2 border-gb0/70 bg-gbx/25" style={{ top: `calc(var(--cell) * ${row})`, height: 'var(--cell)' }} />
                      )}
                      {hit && sym && (
                        <div key={k} className="absolute inset-x-0 z-[4] flex items-center justify-center" style={{ top: `calc(var(--cell) * ${row})`, height: 'var(--cell)' }}>
                          <div className="cell-hit lcd flex h-[92%] w-[86%] items-center justify-center rounded-xl" style={{ boxShadow: '0 0 0 2.5px #0f380f, 0 0 16px rgba(217,240,138,.9)' }}>
                            <Glyph name={sym} size="80%" />
                          </div>
                        </div>
                      )}
                    </div>
                    {spinningReel && i === nextReel && <span className="blink absolute -bottom-[3px] left-1/2 h-1 w-6 -translate-x-1/2 rounded-full bg-gbx" />}
                    {cur?.kind === 'sym' && cur.reel === i && (
                      <div key={`f${k}`} className="float-up left-1/2 top-2 z-10 rounded-lg bg-gb0 px-2 py-0.5 text-center text-[13px] font-black text-gbx text-glow">
                        {cur.points !== 0 && <span>{cur.points > 0 ? '+' : ''}{cur.points}</span>}
                        {cur.text && <span className="block text-[10px]">{cur.text}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {cur?.kind === 'chain' && (
              <div key={`c${k}`} className="float-up z-10 rounded-lg bg-gbx px-2.5 py-1 text-[13px] font-black text-gb0" style={{ left: `${((cur.from + cur.to + 1) / 2 / n) * 100}%`, top: '38%' }}>
                {cur.text}
              </div>
            )}
            {curLine && run.lines.length > 1 && (
              <div className="absolute -top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-gb0 px-2.5 py-0.5 text-[10px] font-extrabold text-gbx shadow-[0_0_10px_rgba(217,240,138,.5)]">
                <LineIcon rows={curLine.rows} />{LINES[curLine.id].name}
              </div>
            )}
            {cur?.kind === 'line' && (
              <div key={`l${k}`} className="pop absolute inset-x-0 top-[38%] z-20 text-center">
                <span className="rounded-xl bg-gb0 px-3 py-1 text-[17px] font-black text-gbx shadow-[0_0_20px_rgba(217,240,138,.6)]">= {fmt(cur.total)}</span>
              </div>
            )}
            {cur?.kind === 'info' && (
              <div key={`i${k}`} className="pop absolute inset-x-0 top-[36%] z-20 text-center">
                <span className="rounded-xl bg-gbx px-4 py-1.5 text-[20px] font-black text-gb0 shadow-[0_0_30px_#d9f08a]">{cur.text}</span>
              </div>
            )}
            {totalPhase && last && (last.jackpot || p.score >= p.target) && <Sparks />}
          </div>
        </section>

        {/* ------------------------------------------------ Hebel */}
        <aside className="flex w-[118px] shrink-0 flex-col items-stretch justify-center gap-1.5">
          <ScoreBox label="Punkte" value={fmt(Math.round(pVal))} bump={k} />
          <ScoreBox label="× Multi" value={fmtMult(showM).slice(1)} bump={k} strong />
          <div className={`flex items-center justify-between rounded-xl px-2.5 py-1 ${showT !== null ? 'lcd' : 'bg-gb0/60'} ${totalPhase ? 'pop shine' : ''}`}>
            <span className={`text-[9px] font-bold uppercase ${showT !== null ? 'text-gb1' : 'text-gb2'}`}>= Gesamt</span>
            <span className="num text-[17px] leading-none">{showT !== null ? fmt(showT) : '–'}</span>
          </div>
          {p.spinning ? (
            <button
              className="px-btn btn-violet glow mx-auto mt-1 flex aspect-square w-[96px] flex-col items-center justify-center rounded-full text-[15px]"
              onPointerDown={() => nextReel >= 0 && stopReel(nextReel)}
            >
              Stopp
              <span className="text-[9px] font-bold normal-case opacity-70">Walze {nextReel + 1}</span>
            </button>
          ) : (
            <button
              className={`px-btn mx-auto mt-1 flex aspect-square w-[96px] flex-col items-center justify-center rounded-full text-[15px] ${canSpin ? 'glow' : ''}`}
              disabled={!canSpin}
              onClick={() => { sfx.spin(); dispatch({ type: 'spin' }); }}
            >
              Dreh
              <span className="num text-[10px] opacity-70">{p.spinsLeft} übrig</span>
            </button>
          )}
          <span className="text-center text-[9px] leading-tight text-gb2">{p.spinning ? 'Walze antippen = anhalten' : `Tempo ${p.speed}/s`}</span>
        </aside>
      </div>

      {/* ------------------------------------------------ Ringband */}
      <RingRail run={run} active={ringActive} text={cur?.kind === 'ring' ? cur.text : undefined} stepKey={k} />

      {intro && overlay === 'play' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="pop panel-solid px-8 py-4 text-center">
            <div className="text-[11px] font-bold uppercase tracking-widest text-gb2">Akt {actOf(run.level)} · {levelTitle(run)}</div>
            <Title className="text-[24px]">{LEVEL_NAMES[pos - 1]}</Title>
            <div className="text-[13px] font-semibold text-gb3">Ziel: <b className="num text-gbx">{fmt(p.target)}</b> Punkte in {p.spinsLeft} Drehs</div>
            {p.rule && <div className="mt-1 text-[12px] font-bold text-gbx">☠ {p.rule.name}: <span className="font-medium text-gb3">{p.rule.desc}</span></div>}
          </div>
        </div>
      )}
      {overlay === 'cleared' && run.payout && <ClearedPanel run={run} dispatch={dispatch} />}
      {overlay === 'gameover' && run.summary && <SummaryPanel run={run} onMenu={onMenu} dispatch={dispatch} />}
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
  const rows: [string, number][] = [['Ebene geschafft', pay.base], [`Drehs übrig (${pay.spins})`, pay.spins], ['Zinsen (je 5 Gold)', pay.interest]];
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
