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
  copperBand: { name: 'Copper Band', rarity: 0, gem: 'R', short: '+3/hit', desc: '+3 damage per hit.' },
  ironLoop: { name: 'Iron Loop', rarity: 0, gem: 'g', short: '+10', desc: '+10 flat damage.' },
  jadeRing: { name: 'Jade Ring', rarity: 0, gem: 'E', short: '×1.5 chain', desc: '×1.5 damage if any chain of 2+ landed.' },
  coil: { name: 'Copper Coil', rarity: 0, gem: 'O', short: '×1.2', desc: '×1.2 damage. Always.' },
  bulwark: { name: 'Bulwark Ring', rarity: 0, gem: 'b', short: '+50% BLK', desc: '+50% of your current Block as flat damage.' },
  spiked: { name: 'Spiked Ring', rarity: 0, gem: 'r', short: '+BLEED', desc: '+1 damage per hit for every 3 Bleed on the enemy.' },
  // ---------------- Rare
  alpha: { name: 'Ring of the Alpha', rarity: 1, gem: 'L', short: '×4 1st', desc: '×4 damage on the first fire of each combat.' },
  lastStand: { name: 'Last-Stand Signet', rarity: 1, gem: 'R', short: '×5 LOW HP', desc: '×5 damage below 25% HP; otherwise ×2 on your final spin (no respins left).' },
  twinFang: { name: 'Twin-Fang Ring', rarity: 1, gem: 'W', short: '×2/pair', desc: '×2 damage for every adjacent Dagger pair on the payline (stacks multiplicatively).' },
  minimalist: { name: 'Minimalist Loop', rarity: 1, gem: 'w', short: '×3 ≤3 SYM', desc: '×3 damage if your reels contain 3 or fewer unique symbols (Blanks ignored).' },
  luckySeven: { name: 'Lucky Seven Band', rarity: 1, gem: 'P', short: '×7 SUM 7', desc: '×7 damage when the values of your rolled dice sum to exactly 7 or 21.' },
  midasRing: { name: 'Midas Ring', rarity: 1, gem: 'Y', short: '+×.25/25G', desc: '+×0.25 multiplier for every 25 unspent Gold.' },
  glass: { name: 'Glass Cannon Band', rarity: 1, gem: 'B', short: '×3 FRAGILE', desc: '×3 damage. 15% chance to shatter after each won combat.' },
  // ---------------- Epic
  echo: { name: 'Echo Ring', rarity: 2, gem: 'V', short: 'ECHO ◀', desc: 'Re-triggers the ring directly to its left.' },
  tinkerer: { name: 'Tinkerer\'s Ring', rarity: 2, gem: 'n', short: 'GROWS/NUDGE', desc: 'Grows +×0.1 permanently every time you Nudge a reel.', growing: true },
  collector: { name: 'Collector\'s Ring', rarity: 2, gem: 'Y', short: 'GROWS/PACK', desc: 'Grows +×0.15 permanently for every Booster Pack you open.', growing: true },
  bloodPact: { name: 'Blood Pact', rarity: 2, gem: 'r', short: '×2.5 −2HP', desc: '×2.5 damage, but you lose 2 HP every fire.' },
  venomSignet: { name: 'Venom Signet', rarity: 2, gem: 'l', short: '+PSN/hit', desc: '+1 damage per hit for every 2 Poison on the enemy.' },
  critCrown: { name: 'Crit Crown', rarity: 2, gem: 'L', short: '×2/CRIT', desc: '×2 damage for every 3+ chain this fire (stacks).' },
  pairRing: { name: 'Pair Ring', rarity: 2, gem: 'E', short: '×1.5/CHAIN', desc: '×1.5 for every chain of 2+ this fire (stacks).' },
  // ---------------- Mythic
  infinity: { name: 'Infinity Loop', rarity: 3, gem: 'V', short: 'GROWS/CRIT', desc: 'Grows +×0.25 permanently for every Critical Burst.', growing: true },
  ouroboros: { name: 'Ouroboros', rarity: 3, gem: 'E', short: '×RINGS', desc: '×(number of rings equipped).' },
  singularity: { name: 'Singularity', rarity: 3, gem: 'K', short: '×SQUARED', desc: 'Applies the ring multiplier built so far a second time (squares it).' },
  goldenRatio: { name: 'Golden Ratio', rarity: 3, gem: 'Y', short: '×1.618^L', desc: '×1.618 for every ring to its LEFT.' },
  phoenix: { name: 'Phoenix Band', rarity: 3, gem: 'O', short: 'REVIVE', desc: 'If you would die, revive at 50% HP. The ring burns up.' },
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
