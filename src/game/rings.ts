import { safe } from './format';
import type { RingInst, Sym } from './types';

export interface RingDef {
  name: string;
  rarity: 0 | 1 | 2 | 3;
  gem: string; // palette char of the gem (sprite tint)
  short: string; // compact label shown under the ring
  desc: string;
  growing?: boolean;
}

/** Ring band colour by rarity (palette chars light/dark): copper, silver, gold, void. */
export const RING_BAND = ['Os', 'wg', 'Yy', 'Vp'];
export const MIN_RING_SLOTS = 4;
export const MAX_RING_SLOTS = 6;
export const RING_PRICE = [40, 70, 115, 185];

export const RINGS: Record<string, RingDef> = {
  // ---------------- Common
  copperBand: { name: 'Kupferreif', rarity: 0, gem: 'R', short: '+3/TREFF', desc: '+3 Schaden pro Treffer.' },
  ironLoop: { name: 'Eisenschlinge', rarity: 0, gem: 'g', short: '+10', desc: '+10 fester Schaden.' },
  jadeRing: { name: 'Jadering', rarity: 0, gem: 'E', short: '×1.5 KETTE', desc: '×1.5 Schaden, wenn eine 2er-Kette (oder länger) fällt.' },
  coil: { name: 'Kupferspule', rarity: 0, gem: 'O', short: '×1.2', desc: '×1.2 Schaden. Immer.' },
  bulwark: { name: 'Bollwerkring', rarity: 0, gem: 'b', short: '+50% BLK', desc: '+50% deines aktuellen Blocks als fester Schaden.' },
  spiked: { name: 'Stachelring', rarity: 0, gem: 'r', short: '+BLUT', desc: '+1 Schaden pro Treffer je 3 Blutung am Gegner.' },
  // ---------------- Rare
  alpha: { name: 'Ring des Alphas', rarity: 1, gem: 'L', short: '×4 ERSTE', desc: '×4 Schaden bei der ersten Auslösung jedes Kampfes.' },
  lastStand: { name: 'Siegel des letzten Gefechts', rarity: 1, gem: 'R', short: '×5 WENIG LP', desc: '×5 Schaden unter 25% LP; sonst ×2 beim letzten Dreh (keine Nachdrehs mehr).' },
  twinFang: { name: 'Zwillingszahn-Ring', rarity: 1, gem: 'W', short: '×2/PAAR', desc: '×2 Schaden für jedes benachbarte Dolchpaar auf der Gewinnlinie (stapelt multiplikativ).' },
  minimalist: { name: 'Minimalistenreif', rarity: 1, gem: 'w', short: '×3 ≤3 SYM', desc: '×3 Schaden, wenn deine Walzen höchstens 3 verschiedene Symbole enthalten (Nieten zählen nicht).' },
  luckySeven: { name: 'Glückssieben-Reif', rarity: 1, gem: 'P', short: '×7 SUMME 7', desc: '×7 Schaden, wenn die Augen deiner Würfel genau 7 oder 21 ergeben.' },
  midasRing: { name: 'Midasring', rarity: 1, gem: 'Y', short: '+×.25/25G', desc: '+×0.25 Multiplikator je 25 ungenutztes Gold.' },
  glass: { name: 'Glaskanonen-Reif', rarity: 1, gem: 'B', short: '×3 FRAGIL', desc: '×3 Schaden. 15% Chance, nach jedem gewonnenen Kampf zu zerbrechen.' },
  // ---------------- Epic
  echo: { name: 'Echoring', rarity: 2, gem: 'V', short: 'ECHO ◀', desc: 'Löst den Ring direkt links davon erneut aus.' },
  tinkerer: { name: 'Tüftlerring', rarity: 2, gem: 'n', short: 'WÄCHST/STUPS', desc: 'Wächst dauerhaft um +×0.1 bei jedem Stups einer Walze.', growing: true },
  collector: { name: 'Sammlerring', rarity: 2, gem: 'Y', short: 'WÄCHST/PACK', desc: 'Wächst dauerhaft um +×0.15 für jedes geöffnete Booster-Pack.', growing: true },
  bloodPact: { name: 'Blutpakt', rarity: 2, gem: 'r', short: '×2.5 −2LP', desc: '×2.5 Schaden, aber du verlierst 2 LP pro Auslösung.' },
  venomSignet: { name: 'Giftsiegel', rarity: 2, gem: 'l', short: '+GIFT/TREFF', desc: '+1 Schaden pro Treffer je 2 Gift am Gegner.' },
  critCrown: { name: 'Kritkrone', rarity: 2, gem: 'L', short: '×2/KRIT', desc: '×2 Schaden für jede 3er-Kette (oder länger) dieser Auslösung (stapelt).' },
  pairRing: { name: 'Paarring', rarity: 2, gem: 'E', short: '×1.5/KETTE', desc: '×1.5 für jede 2er-Kette (oder länger) dieser Auslösung (stapelt).' },
  // ---------------- Mythic
  infinity: { name: 'Unendlichkeitsschleife', rarity: 3, gem: 'V', short: 'WÄCHST/KRIT', desc: 'Wächst dauerhaft um +×0.25 bei jedem Kritischen Ausbruch.', growing: true },
  ouroboros: { name: 'Ouroboros', rarity: 3, gem: 'E', short: '×RINGE', desc: '×(Anzahl angelegter Ringe).' },
  singularity: { name: 'Singularität', rarity: 3, gem: 'K', short: '×QUADRAT', desc: 'Wendet den bisherigen Ring-Multiplikator ein zweites Mal an (quadriert ihn).' },
  goldenRatio: { name: 'Goldener Schnitt', rarity: 3, gem: 'Y', short: '×1.618^L', desc: '×1.618 für jeden Ring LINKS davon.' },
  phoenix: { name: 'Phönixreif', rarity: 3, gem: 'O', short: 'WIEDERBELEB', desc: 'Würdest du sterben, lebst du mit 50% LP wieder auf. Der Ring verbrennt.' },
};

export interface RingCtx {
  firstFire: boolean;
  hpRatio: number;
  respins: number;
  gold: number;
  uniqueSyms: number;
  payline: Sym[];
  diceSum: number;
  chains: number[]; // chain lengths
  block: number;
  enemyPoison: number;
  enemyBleed: number;
}

type Op = { add: number } | { mul: number } | null;

export interface RingTrigger {
  index: number;
  text: string;
}

export interface RingResult {
  damage: number;
  factor: number; // damage / base (1 if base was 0)
  triggers: RingTrigger[];
  selfDamage: number;
}

const fmtX = (v: number) => (v >= 100 ? `×${Math.round(v)}` : `×${Math.round(v * 100) / 100}`);

/** Each ring yields one op given the running state; order matters: +flat before ×mult gets multiplied. */
function ringOp(r: RingInst, i: number, rings: RingInst[], ctx: RingCtx, hits: number, base: number, cur: number): Op {
  const perHit = (v: number) => ({ add: v * Math.max(1, hits) });
  switch (r.key) {
    case 'copperBand':
      return perHit(3);
    case 'ironLoop':
      return { add: 10 };
    case 'jadeRing':
      return ctx.chains.some((n) => n >= 2) ? { mul: 1.5 } : null;
    case 'coil':
      return { mul: 1.2 };
    case 'bulwark':
      return ctx.block > 0 ? { add: Math.floor(ctx.block / 2) } : null;
    case 'spiked':
      return ctx.enemyBleed >= 3 ? perHit(Math.floor(ctx.enemyBleed / 3)) : null;
    case 'alpha':
      return ctx.firstFire ? { mul: 4 } : null;
    case 'lastStand':
      return ctx.hpRatio < 0.25 ? { mul: 5 } : ctx.respins === 0 ? { mul: 2 } : null;
    case 'twinFang': {
      let pairs = 0;
      for (let k = 0; k + 1 < ctx.payline.length; k++) if (ctx.payline[k] === 'dagger' && ctx.payline[k + 1] === 'dagger') pairs++;
      return pairs > 0 ? { mul: 2 ** pairs } : null;
    }
    case 'minimalist':
      return ctx.uniqueSyms <= 3 ? { mul: 3 } : null;
    case 'luckySeven':
      return ctx.diceSum === 7 || ctx.diceSum === 21 ? { mul: 7 } : null;
    case 'midasRing': {
      const m = 1 + 0.25 * Math.floor(ctx.gold / 25);
      return m > 1 ? { mul: m } : null;
    }
    case 'glass':
      return { mul: 3 };
    case 'tinkerer':
    case 'collector':
    case 'infinity':
      return r.grow > 0 ? { mul: 1 + r.grow } : null;
    case 'bloodPact':
      return { mul: 2.5 };
    case 'venomSignet':
      return ctx.enemyPoison >= 2 ? perHit(Math.floor(ctx.enemyPoison / 2)) : null;
    case 'critCrown': {
      const crits = ctx.chains.filter((n) => n >= 3).length;
      return crits > 0 ? { mul: 2 ** crits } : null;
    }
    case 'pairRing': {
      const n = ctx.chains.filter((c) => c >= 2).length;
      return n > 0 ? { mul: 1.5 ** n } : null;
    }
    case 'ouroboros':
      return rings.length > 1 ? { mul: rings.length } : null;
    case 'singularity':
      return base > 0 && cur / base > 1 ? { mul: cur / base } : null;
    case 'goldenRatio':
      return i > 0 ? { mul: 1.618 ** i } : null;
    default:
      return null; // echo / phoenix handled elsewhere
  }
}

/**
 * Resolve the ring rail left to right on the damage pool of one fire.
 * `base` = total damage of the fire before rings, `hits` = number of damage instances.
 */
export function applyRings(rings: RingInst[], ctx: RingCtx, base: number, hits: number): RingResult {
  let cur = base;
  const ops: Op[] = [];
  const triggers: RingTrigger[] = [];
  let selfDamage = 0;
  const apply = (op: Op, index: number, prefix = '') => {
    if (!op) return;
    if ('add' in op) {
      if (op.add <= 0) return;
      cur = safe(cur + op.add);
      triggers.push({ index, text: `${prefix}+${Math.round(op.add)}` });
    } else {
      if (op.mul === 1) return;
      cur = safe(cur * op.mul);
      triggers.push({ index, text: `${prefix}${fmtX(op.mul)}!` });
    }
  };
  rings.forEach((r, i) => {
    if (r.key === 'echo') {
      const prev = i > 0 ? ops[i - 1] : null;
      // an echo of an add/mul replays it; singularity-style ops are replayed by value
      ops.push(prev);
      apply(prev, i, 'ECHO ');
      return;
    }
    const op = ringOp(r, i, rings, ctx, hits, base, cur);
    ops.push(op);
    if (r.key === 'bloodPact') selfDamage += 2;
    apply(op, i);
  });
  const factor = base > 0 ? cur / base : 1;
  return { damage: safe(Math.round(cur)), factor: safe(factor), triggers, selfDamage };
}

export function ringSellValue(key: string) {
  return Math.floor(RING_PRICE[RINGS[key].rarity] / 2);
}
