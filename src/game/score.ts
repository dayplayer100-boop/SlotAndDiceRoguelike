import { COMBO_ORDER, COMBOS, SYMBOLS } from './data';
import type { ComboId, ScoreStep, Sym } from './types';

type StepIn = ScoreStep extends infer T ? (T extends unknown ? Omit<T, 'p' | 'm'> : never) : never;

export interface ComboMatch {
  combo: ComboId;
  scoring: number[]; // Indizes in der gespielten Auswahl
  as: Sym[]; // effektives Symbol je gespieltem Platz (Regenbogen übernimmt die Gruppe)
  groups: number[]; // Gruppengrößen (für Ringe)
}

const cls = (y: Sym) => SYMBOLS[y].cls;

/** Beste Kombo aus bis zu 5 Symbolen. Nieten zählen nie, Regenbogen sind Joker. */
export function findCombo(syms: Sym[]): ComboMatch {
  const idx = syms.map((_, i) => i);
  const live = idx.filter((i) => syms[i] !== 'blank');
  const wilds = live.filter((i) => syms[i] === 'wild');
  const normal = live.filter((i) => syms[i] !== 'wild');
  const w = wilds.length;
  const by = new Map<Sym, number[]>();
  for (const i of normal) by.set(syms[i], [...(by.get(syms[i]) ?? []), i]);
  const groups = [...by.entries()].sort((a, b) => b[1].length - a[1].length || SYMBOLS[b[0]].points - SYMBOLS[a[0]].points);
  const c1 = groups[0]?.[1].length ?? 0;
  const c2 = groups[1]?.[1].length ?? 0;
  const as = [...syms];
  const top = groups[0]?.[0] ?? 'wild';
  const adopt = (sym: Sym) => wilds.forEach((i) => (as[i] = sym));
  const full5 = live.length === 5;
  const ok: Record<ComboId, boolean> = {
    five: full5 && c1 + w >= 5,
    four: c1 + w >= 4,
    fullHouse: full5 && c1 >= 1 && Math.max(0, 3 - c1) + Math.max(0, 2 - c2) <= w && c1 + c2 + w >= 5,
    set: full5 && new Set(normal.map((i) => cls(syms[i]))).size <= 1 && normal.every((i) => cls(syms[i])),
    triple: c1 + w >= 3,
    rainbow: full5 && by.size === normal.length,
    twoPair: c1 >= 1 && Math.max(0, 2 - c1) + Math.max(0, 2 - c2) <= w && c1 + c2 + w >= 4,
    pair: c1 + w >= 2,
    single: true,
  };
  const combo = [...COMBO_ORDER].reverse().find((k) => ok[k])!;
  let scoring: number[];
  let grp: number[] = [];
  switch (combo) {
    case 'five':
    case 'four':
    case 'triple':
    case 'pair':
      adopt(top);
      scoring = [...(groups[0]?.[1] ?? []), ...wilds].sort((a, b) => a - b);
      grp = [scoring.length];
      break;
    case 'fullHouse':
    case 'twoPair': {
      const need1 = (combo === 'fullHouse' ? 3 : 2) - c1;
      wilds.forEach((i, k) => (as[i] = k < need1 ? top : (groups[1]?.[0] ?? top)));
      scoring = [...(groups[0]?.[1] ?? []), ...(groups[1]?.[1] ?? []), ...wilds].sort((a, b) => a - b);
      grp = combo === 'fullHouse' ? [3, 2] : [2, 2];
      break;
    }
    case 'set':
    case 'rainbow':
      scoring = live;
      break;
    default: {
      const best = normal.sort((a, b) => SYMBOLS[syms[b]].points - SYMBOLS[syms[a]].points)[0] ?? wilds[0];
      scoring = best === undefined ? [] : [best];
    }
  }
  return { combo, scoring, as, groups: grp };
}

export interface HandCtx {
  relics: string[];
  symLevels: Partial<Record<Sym, number>>;
  comboLv: Partial<Record<ComboId, number>>;
  ban?: Sym;
  halfMult?: boolean;
  permMult: number;
}

export interface HandScore extends ComboMatch {
  line: Sym[]; // gewertete Symbole (effektiv)
  played: Sym[];
  points: number;
  mult: number;
  steps: ScoreStep[];
  gold: number;
  extraPlays: number;
  jackpot: boolean;
  bombs: number[]; // Indizes gespielter Bomben, die explodieren
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function comboBase(combo: ComboId, lv = 0) {
  const d = COMBOS[combo];
  return { p: d.p + d.lp * lv, m: d.m + d.lm * lv };
}

export function scoreHand(raw: Sym[], ctx: HandCtx): HandScore {
  const has = (k: string) => ctx.relics.includes(k);
  const eff = raw.map((y): Sym => (y === 'blank' && has('blackHole') ? 'wild' : y === ctx.ban ? 'blank' : y));
  const match = findCombo(eff);
  const lv = (s: Sym) => ctx.symLevels[s] ?? 0;
  const base = comboBase(match.combo, ctx.comboLv[match.combo] ?? 0);
  let points = base.p;
  let comboM = base.m;
  if (ctx.halfMult) comboM = Math.max(1, Math.floor(comboM / 2));
  let add = 0;
  let x = ctx.permMult;
  let gold = 0;
  let extraPlays = 0;
  const bombs: number[] = [];
  const steps: ScoreStep[] = [];
  const push = (st: StepIn) => steps.push({ ...st, p: Math.max(0, points), m: r2((comboM + add) * x) } as ScoreStep);
  push({ kind: 'combo', combo: match.combo, text: COMBOS[match.combo].name });
  let sevens = 0;
  for (const i of match.scoring) {
    const s = match.as[i];
    const wasWild = eff[i] === 'wild';
    if (wasWild && has('wildHeart')) add += 4;
    if (s === 'wild') {
      push({ kind: 'sym', tile: i, points: 0, text: wasWild && has('wildHeart') ? '+4 M' : 'JOKER' });
      continue;
    }
    let b = SYMBOLS[s].points;
    if (s === 'cherry' && has('pit')) b += 4;
    if (s === 'lemon' && has('press')) b += 4;
    if (s === 'bell' && has('clapper')) b += 5;
    if (s === 'skull' && has('deathMask')) b = 0;
    if (b > 0) b *= 1 + 0.5 * lv(s);
    if (has('loupe')) b += 2;
    const pts = Math.round(b);
    points += pts;
    let text: string | undefined;
    if (s === 'clover') {
      add += 2 + lv(s);
      text = `+${2 + lv(s)} M`;
    } else if (s === 'gem') {
      const g = 3 + lv(s) + (has('whetstone') ? 2 : 0);
      add += g;
      text = `+${g} M`;
    } else if (s === 'star') {
      const f = (has('starChart') ? 2 : 1.5) + 0.25 * lv(s);
      x *= f;
      text = `×${r2(f)}`;
    } else if (s === 'skull') {
      x *= 2;
      text = '×2';
    } else if (s === 'coin') {
      const g = 1 + (has('luckyCoin') ? 1 : 0);
      gold += g;
      text = `+${g} G`;
    } else if (s === 'bomb' && !wasWild) {
      if (!has('fuse')) bombs.push(i);
      text = 'BUMM!';
    } else if (s === 'heart' && match.combo !== 'single' && !extraPlays) {
      extraPlays = 1;
      text = '+1 ZUG';
    } else if (s === 'seven') sevens++;
    push({ kind: 'sym', tile: i, points: pts, text });
  }
  const jackpot = sevens >= (has('rigged') ? 2 : 3);
  if (jackpot) {
    x *= 2;
    push({ kind: 'info', text: 'JACKPOT! ×2' });
  }
  if (has('crown')) {
    x *= 2;
    push({ kind: 'info', text: 'KRONE ×2' });
  }
  return {
    ...match,
    line: match.scoring.map((i) => match.as[i]),
    played: eff,
    points: Math.max(0, points),
    mult: r2((comboM + add) * x),
    steps,
    gold,
    extraPlays,
    jackpot,
    bombs,
  };
}
