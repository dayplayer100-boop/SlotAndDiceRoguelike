import { CHAIN_MULT, SYMBOLS } from './data';
import type { ScoreStep, Sym } from './types';

type StepIn = ScoreStep extends infer T ? (T extends unknown ? Omit<T, 'p' | 'm'> : never) : never;

export interface Chain {
  sym: Sym;
  start: number;
  n: number;
}

/** Ketten gleicher Nachbarn; Regenbogen passt zu allem, Nieten trennen. */
export function findChains(line: Sym[]): Chain[] {
  const out: Chain[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === 'blank') {
      i++;
      continue;
    }
    let sym: Sym = line[i];
    let j = i + 1;
    while (j < line.length && line[j] !== 'blank') {
      const y = line[j];
      if (y === 'wild' || y === sym) {
        j++;
      } else if (sym === 'wild') {
        sym = y;
        j++;
      } else break;
    }
    out.push({ sym, start: i, n: j - i });
    i = j;
  }
  return out;
}

export interface LineCtx {
  relics: string[];
  symLevels: Partial<Record<Sym, number>>;
  ban?: Sym;
  halfChain?: boolean;
  permMult: number;
}

export interface LineScore {
  line: Sym[];
  points: number;
  mult: number;
  steps: ScoreStep[];
  chains: number[];
  gold: number;
  extraSpins: number;
  jackpot: boolean;
  bombs: number[];
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function scoreLine(raw: Sym[], ctx: LineCtx): LineScore {
  const has = (k: string) => ctx.relics.includes(k);
  const line = raw.map((y) => (y === 'blank' && has('blackHole') ? 'wild' : y));
  const lv = (s: Sym) => ctx.symLevels[s] ?? 0;
  const steps: ScoreStep[] = [];
  const chains = findChains(line);
  const chainAt = line.map((_, i) => chains.find((c) => i >= c.start && i < c.start + c.n)!);
  let points = 0;
  let add = 0;
  let x = ctx.permMult;
  let gold = 0;
  let extraSpins = 0;
  let jackpot = false;
  const bombs: number[] = [];
  const push = (st: StepIn) => steps.push({ ...st, p: Math.max(0, points), m: r2((1 + add) * x) } as ScoreStep);

  line.forEach((y, i) => {
    const ch = chainAt[i];
    const n = ch && ch.n >= 2 ? ch.n : 1;
    const s: Sym = y === 'wild' && n >= 2 ? ch.sym : y;
    if (y === 'blank') return;
    if (s === ctx.ban) {
      push({ kind: 'sym', reel: i, points: 0, text: 'VERBOTEN' });
      return;
    }
    if (y === 'wild' && has('wildHeart')) add += 2;
    if (s === 'wild') {
      push({ kind: 'sym', reel: i, points: 0, text: 'PASST' });
      return;
    }
    let base = SYMBOLS[s].points;
    if (s === 'cherry' && has('pit')) base += 3;
    if (s === 'lemon' && has('press')) base += 4;
    if (s === 'bell' && has('clapper')) base += 5;
    if (s === 'skull' && has('deathMask')) base = 0;
    if (base > 0) base = base * (1 + 0.5 * lv(s));
    if (has('loupe')) base += 1;
    const pts = Math.round(base * n);
    points += pts;
    let text: string | undefined;
    if (s === 'clover') {
      add += 1 + lv(s);
      text = `+${1 + lv(s)} M`;
    } else if (s === 'gem') {
      const g = 2 + lv(s) + (has('whetstone') ? 1 : 0);
      add += g;
      text = `+${g} M`;
    } else if (s === 'star') {
      const f = (has('starChart') ? 1.75 : 1.5) + 0.25 * lv(s);
      x *= f;
      text = `×${r2(f)}`;
    } else if (s === 'skull') {
      x *= 2;
      text = '×2';
    } else if (s === 'coin') {
      const g = 1 + (has('luckyCoin') ? 1 : 0);
      gold += g;
      text = `+${g} G`;
    } else if (s === 'bomb' && !has('fuse')) {
      bombs.push(i);
      text = 'BUMM!';
    }
    push({ kind: 'sym', reel: i, points: pts, text });
  });

  for (const ch of chains) {
    if (ch.n < 2 || ch.sym === ctx.ban) continue;
    let cm = CHAIN_MULT[Math.min(ch.n, CHAIN_MULT.length - 1)];
    if (ctx.halfChain) cm = Math.floor(cm / 2);
    add += cm;
    push({ kind: 'chain', from: ch.start, to: ch.start + ch.n - 1, text: `${ch.n}ER-KETTE +${cm} M`, mult: cm });
    if (ch.sym === 'seven' && ch.n >= (has('rigged') ? 2 : 3)) {
      jackpot = true;
      x *= 2;
      push({ kind: 'info', text: 'JACKPOT! ×2' });
    }
    if (ch.sym === 'heart') {
      extraSpins++;
      push({ kind: 'info', text: '+1 DREH' });
    }
  }
  if (has('crown')) {
    x *= 2;
    push({ kind: 'info', text: 'KRONE ×2' });
  }
  return {
    line,
    points: Math.max(0, points),
    mult: r2((1 + add) * x),
    steps,
    chains: chains.filter((c) => c.n >= 2).map((c) => c.n),
    gold,
    extraSpins,
    jackpot,
    bombs,
  };
}
