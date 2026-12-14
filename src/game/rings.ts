import { safe } from './format';
import type { RingInst, Sym } from './types';

export interface RingDef {
  name: string;
  rarity: 0 | 1 | 2 | 3;
  gem: string; // palette char of the gem (sprite tint)
  short: string; // compact label shown under the ring
  desc: string;
  growing?: boolean;
  evo?: boolean;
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
  // ---------------- Erweiterung
  frostBand: { name: 'Frostreif', rarity: 0, gem: 'B', short: '×1.5 FROST', desc: '×1.5 Schaden, wenn der Gegner Frost hat.' },
  silverLoop: { name: 'Silberschlinge', rarity: 0, gem: 'w', short: '+2/EBENE', desc: '+2 fester Schaden pro erreichter Ebene.' },
  rubyBand: { name: 'Rubinreif', rarity: 0, gem: 'R', short: '×1.4 VOLL', desc: '×1.4 Schaden bei vollen LP.' },
  starBand: { name: 'Sternreif', rarity: 0, gem: 'L', short: '+KRAFT/TREFF', desc: '+Kraft als Bonus pro Treffer (zählt doppelt).' },
  stormRing: { name: 'Sturmring', rarity: 1, gem: 'L', short: '×2 BLITZ', desc: '×2 Schaden, wenn ein Blitz auf der Gewinnlinie liegt.' },
  fuseRing: { name: 'Zünderring', rarity: 1, gem: 'O', short: '×1.5/BOMBE', desc: '×1.5 Schaden pro Bombe auf der Gewinnlinie (stapelt).' },
  mirrorRing: { name: 'Spiegelring', rarity: 1, gem: 'W', short: 'SPIEGEL ▶', desc: 'Löst den Ring direkt RECHTS davon schon vorher einmal aus.' },
  gamblerRing: { name: 'Zockerring', rarity: 1, gem: 'P', short: '×3 / ×0.75', desc: '50%: ×3 Schaden, sonst ×0.75.' },
  oddRing: { name: 'Ungerader Reif', rarity: 1, gem: 'b', short: '×2.5 UNGERADE', desc: '×2.5 Schaden, wenn die Würfelsumme ungerade ist.' },
  hourglass: { name: 'Sanduhrring', rarity: 2, gem: 'Y', short: '×+.25/ZUG', desc: '×(1 + 0.25 pro Zug in diesem Kampf). Lange Kämpfe lohnen sich.' },
  vampRing: { name: 'Vampirring', rarity: 2, gem: 'r', short: '×1.5 +1LP', desc: '×1.5 Schaden und heilt 1 LP pro Auslösung.' },
  prismRing: { name: 'Prismenring', rarity: 2, gem: 'B', short: '×1.2/SYM', desc: '×1.2 pro verschiedenem Symbol auf der Gewinnlinie.' },
  bountyRing: { name: 'Kopfgeldring', rarity: 2, gem: 'Y', short: 'WÄCHST/KILL', desc: 'Wächst dauerhaft um +×0.1 für jeden besiegten Gegner.', growing: true },
  voidRing: { name: 'Leerenreif', rarity: 3, gem: 'K', short: '×LEERE', desc: '×(1 + 1.5 pro freiem Ringplatz). Weniger ist mehr.' },
  kingRing: { name: 'Königsring', rarity: 3, gem: 'L', short: '×2/MYTH', desc: '×2 für jeden mythischen Ring auf der Leiste (inkl. sich selbst).' },
  eternity: { name: 'Ewigkeitsreif', rarity: 3, gem: 'V', short: 'WÄCHST/BOSS', desc: 'Wächst dauerhaft um +×0.5 pro besiegtem Boss. Startet bei ×1.5.', growing: true },
  alloyBand: { name: 'Legierungs-Reif', rarity: 3, gem: 'Y', short: '+15 +6/TR', desc: '+15 fester Schaden und +6 pro Treffer.', evo: true },
  endlessMirror: { name: 'Endlos-Spiegel', rarity: 3, gem: 'W', short: '◀◀ ▶▶', desc: 'Löst den linken und rechten Nachbarring je 2× aus.', evo: true },
  diamondCannon: { name: 'Diamantkanone', rarity: 3, gem: 'w', short: '×4 FEST', desc: '×4 Schaden. Unzerstörbar.', evo: true },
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
  enemyChill: number;
  floor: number;
  turn: number;
  power: number;
  rand: number; // 0..1, deterministic from the run RNG
  ringSlots: number;
  focus?: number; // Fokus-Slot: Index des Rings ohne Malus
  leftBoost?: number; // Ringmeister: linker Ring +x
  resonance?: boolean; // Resonanz: ×1.2 bei zwei ×-Ringen nacheinander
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
  selfHeal: number;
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
    case 'diamondCannon':
      return { mul: 4 };
    case 'alloyBand':
      return { add: 15 + 6 * Math.max(1, hits) };
    case 'tinkerer':
    case 'collector':
    case 'infinity':
    case 'bountyRing':
      return r.grow > 0 ? { mul: 1 + r.grow } : null;
    case 'eternity':
      return { mul: 1.5 + r.grow };
    case 'frostBand':
      return ctx.enemyChill > 0 ? { mul: 1.5 } : null;
    case 'silverLoop':
      return { add: 2 * ctx.floor };
    case 'rubyBand':
      return ctx.hpRatio >= 1 ? { mul: 1.4 } : null;
    case 'starBand':
      return ctx.power > 0 ? perHit(ctx.power) : null;
    case 'stormRing':
      return ctx.payline.includes('bolt') ? { mul: 2 } : null;
    case 'fuseRing': {
      const n = ctx.payline.filter((y) => y === 'bomb').length;
      return n > 0 ? { mul: 1.5 ** n } : null;
    }
    case 'gamblerRing':
      return ctx.rand < 0.5 ? { mul: 3 } : ctx.focus === i ? null : { mul: 0.75 };
    case 'oddRing':
      return ctx.diceSum % 2 === 1 ? { mul: 2.5 } : null;
    case 'hourglass':
      return ctx.turn > 0 ? { mul: 1 + 0.25 * ctx.turn } : null;
    case 'vampRing':
      return { mul: 1.5 };
    case 'prismRing': {
      const u = new Set(ctx.payline.filter((y) => y !== 'blank')).size;
      return u > 1 ? { mul: 1.2 ** u } : null;
    }
    case 'voidRing': {
      const free = Math.max(0, ctx.ringSlots - rings.length);
      return free > 0 ? { mul: 1 + 1.5 * free } : null;
    }
    case 'kingRing': {
      const n = rings.filter((x) => RINGS[x.key]?.rarity === 3).length;
      return { mul: 2 ** n };
    }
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
  let selfHeal = 0;
  let lastWasMul = false;
  const boost = (op: Op, index: number): Op => {
    if (!op || index !== 0 || !ctx.leftBoost) return op;
    return 'add' in op ? { add: op.add * (1 + ctx.leftBoost) } : { mul: 1 + (op.mul - 1) * (1 + ctx.leftBoost) };
  };
  const apply = (op: Op, index: number, prefix = '') => {
    if (!op) return;
    if ('add' in op) {
      if (op.add <= 0) return;
      cur = safe(cur + op.add);
      triggers.push({ index, text: `${prefix}+${Math.round(op.add)}` });
      lastWasMul = false;
    } else {
      if (op.mul === 1) return;
      cur = safe(cur * op.mul);
      triggers.push({ index, text: `${prefix}${fmtX(op.mul)}!` });
      if (ctx.resonance && lastWasMul && op.mul > 1) {
        cur = safe(cur * 1.2);
        triggers.push({ index, text: 'RESONANZ ×1.2' });
      }
      lastWasMul = op.mul > 1;
    }
  };
  // Echo-/Spiegel-Ringe lösen niemals andere Kopier-Ringe aus (visited verhindert Endlosschleifen)
  const COPY = new Set(['echo', 'mirrorRing', 'endlessMirror']);
  const opOf = (j: number, visited: Set<number>): Op => {
    const r = rings[j];
    if (!r || visited.has(j) || COPY.has(r.key)) return null;
    visited.add(j);
    return boost(ringOp(r, j, rings, ctx, hits, base, cur), j);
  };
  rings.forEach((r, i) => {
    if (r.key === 'echo') {
      const prev = i > 0 ? ops[i - 1] : null;
      ops.push(prev);
      apply(prev, i, 'ECHO ');
      return;
    }
    if (r.key === 'mirrorRing') {
      const op = opOf(i + 1, new Set([i]));
      ops.push(op);
      apply(op, i, 'SPIEGEL ');
      return;
    }
    if (r.key === 'endlessMirror') {
      const visited = new Set([i]);
      const left = i > 0 ? ops[i - 1] : null;
      const right = opOf(i + 1, visited);
      for (let k = 0; k < 2; k++) {
        apply(left, i, 'ENDLOS ◀ ');
        apply(right, i, 'ENDLOS ▶ ');
      }
      ops.push(right ?? left);
      return;
    }
    const op = boost(ringOp(r, i, rings, ctx, hits, base, cur), i);
    ops.push(op);
    if (r.key === 'bloodPact' && ctx.focus !== i) selfDamage += 2;
    if (r.key === 'vampRing') selfHeal += 1;
    apply(op, i);
  });
  const factor = base > 0 ? cur / base : 1;
  return { damage: safe(Math.round(cur)), factor: safe(factor), triggers, selfDamage, selfHeal };
}

export function ringSellValue(key: string) {
  return Math.floor(RING_PRICE[RINGS[key].rarity] / 2);
}
