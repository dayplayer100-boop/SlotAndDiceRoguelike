import type { ComboId, RingInst, Sym } from './types';

export interface RingCtx {
  line: Sym[]; // gewertete Symbole
  played: Sym[]; // alle gespielten Symbole
  combo: ComboId;
  chains: number[]; // Gruppengrößen der Kombo (2+)
  firstSpin: boolean;
  lastSpin: boolean;
  gold: number;
  ringSlots: number;
  rand: number; // 0..1 deterministisch aus dem Lauf-RNG
  mythics: number;
}

export type RingOp = { p?: number; m?: number; x?: number; gold?: number } | null;

export interface RingDef {
  name: string;
  rarity: 0 | 1 | 2 | 3;
  short: string;
  desc: string;
  growing?: boolean;
  apply?: (c: RingCtx, r: RingInst) => RingOp;
}

const count = (c: RingCtx, s: Sym) => c.line.filter((y) => y === s).length;
const per = (s: Sym, k: number, kind: 'p' | 'm'): RingDef['apply'] => (c) => {
  const n = count(c, s);
  return n ? { [kind]: n * k } : null;
};

export const RINGS: Record<string, RingDef> = {
  copper: { name: 'Kupferreif', rarity: 0, short: '+20 P', desc: '+20 Punkte.', apply: () => ({ p: 20 }) },
  iron: { name: 'Eisenreif', rarity: 0, short: '+4 M', desc: '+4 Multi.', apply: () => ({ m: 4 }) },
  cherryRing: { name: 'Kirschring', rarity: 0, short: '+3 M/KIR', desc: '+3 Multi je Kirsche gewertet.', apply: per('cherry', 3, 'm') },
  lemonRing: { name: 'Zitronenring', rarity: 0, short: '+15 P/ZIT', desc: '+15 Punkte je Zitrone gewertet.', apply: per('lemon', 15, 'p') },
  bellRing: { name: 'Glockenring', rarity: 0, short: '+3 M/GLO', desc: '+3 Multi je Glocke gewertet.', apply: per('bell', 3, 'm') },
  coinRing: { name: 'Münzring', rarity: 0, short: '+1 G/MÜN', desc: '+1 Gold und +8 Punkte je Münze gewertet.', apply: (c) => (count(c, 'coin') ? { p: 8 * count(c, 'coin'), gold: count(c, 'coin') } : null) },
  pair: { name: 'Paarring', rarity: 0, short: '+6 M PAAR', desc: '+6 Multi bei Paar oder besser.', apply: (c) => (c.combo !== 'single' ? { m: 6 } : null) },
  twins: { name: 'Zwillingsband', rarity: 0, short: '+40 P 2PAAR', desc: '+40 Punkte bei Doppelpaar oder Volles Haus.', apply: (c) => (c.combo === 'twoPair' || c.combo === 'fullHouse' ? { p: 40 } : null) },
  rainbowRing: { name: 'Prisma', rarity: 1, short: '×3 BUNT', desc: 'Multi ×3 bei Bunter Reihe.', apply: (c) => (c.combo === 'rainbow' ? { x: 3 } : null) },
  setRing: { name: 'Sammlerstück', rarity: 1, short: '×3 SAMML', desc: 'Multi ×3 bei Sammlung.', apply: (c) => (c.combo === 'set' ? { x: 3 } : null) },
  clover: { name: 'Kleeblattring', rarity: 0, short: '+2 M/KLEE', desc: '+2 Multi je Klee gewertet.', apply: per('clover', 2, 'm') },
  opener: { name: 'Eröffner', rarity: 0, short: '×2 1.ZUG', desc: 'Multi ×2 beim ersten Zug jeder Ebene.', apply: (c) => (c.firstSpin ? { x: 2 } : null) },
  closer: { name: 'Schlussglocke', rarity: 1, short: '×3 LETZTER', desc: 'Multi ×3 beim letzten Zug einer Ebene.', apply: (c) => (c.lastSpin ? { x: 3 } : null) },
  blankEater: { name: 'Nietenfresser', rarity: 0, short: '+20 P/NIE', desc: '+20 Punkte je mitgespielter Niete.', apply: (c) => {
    const n = c.played.filter((y) => y === 'blank').length;
    return n ? { p: 20 * n } : null;
  } },
  triple: { name: 'Drillingsring', rarity: 1, short: '×2 3ER', desc: 'Multi ×2 bei Drilling, Volles Haus, Vierling oder Fünfling.', apply: (c) => (['triple', 'fullHouse', 'four', 'five'].includes(c.combo) ? { x: 2 } : null) },
  colorful: { name: 'Bunter Reif', rarity: 1, short: '+2 M/ART', desc: '+2 Multi je verschiedenem Symbol gewertet.', apply: (c) => ({ m: 2 * new Set(c.line.filter((y) => y !== 'blank')).size }) },
  goldRing: { name: 'Goldring', rarity: 1, short: '+1 M/5G', desc: '+1 Multi je 5 Gold, das du besitzt.', apply: (c) => (c.gold >= 5 ? { m: Math.floor(c.gold / 5) } : null) },
  gemBand: { name: 'Diamantband', rarity: 1, short: '+4 M/DIA', desc: '+4 Multi je Diamant gewertet.', apply: per('gem', 4, 'm') },
  sevens: { name: 'Siebenerring', rarity: 1, short: '×7 2×7', desc: 'Multi ×7, wenn mindestens 2 Sieben gewertet werden.', apply: (c) => (count(c, 'seven') >= 2 ? { x: 7 } : null) },
  gambler: { name: 'Zockerring', rarity: 1, short: '×3 / ×0.5', desc: 'Münzwurf: Multi ×3 oder ×0.5.', apply: (c) => ({ x: c.rand < 0.5 ? 3 : 0.5 }) },
  growing: { name: 'Wachsender Reif', rarity: 1, short: 'WÄCHST', desc: 'Startet bei +1 Multi, wächst nach jeder geschafften Ebene um +1.', growing: true, apply: (_c, r) => ({ m: 1 + r.grow }) },
  collector: { name: 'Sammlerring', rarity: 1, short: 'WÄCHST', desc: '+15 Punkte je geöffnetem Booster-Pack.', growing: true, apply: (_c, r) => (r.grow ? { p: 15 * r.grow } : null) },
  glass: { name: 'Glaskanone', rarity: 2, short: '×3 FRAGIL', desc: 'Multi ×3. 1 zu 6: zerbricht nach einer geschafften Ebene.', apply: () => ({ x: 3 }) },
  echo: { name: 'Echoring', rarity: 2, short: '◀ KOPIE', desc: 'Kopiert den Ring links daneben.' },
  mirror: { name: 'Spiegelring', rarity: 2, short: 'KOPIE ▶', desc: 'Kopiert den Ring rechts daneben.' },
  voidRing: { name: 'Leerenreif', rarity: 2, short: '×LEERE', desc: 'Multi ×(1 + 1 je freiem Ringplatz).', apply: () => null },
  golden: { name: 'Goldener Schnitt', rarity: 2, short: '×1.6^LINKS', desc: 'Multi ×1.6 je Ring links davon.', apply: () => null },
  fullHouse: { name: 'Volltreffer', rarity: 2, short: '×3 GROSS', desc: 'Multi ×3 bei Volles Haus, Vierling oder Fünfling.', apply: (c) => (['fullHouse', 'four', 'five'].includes(c.combo) ? { x: 3 } : null) },
  heartbeat: { name: 'Herzschlag', rarity: 2, short: '+1 ZUG', desc: '+1 Spielzug in jeder Ebene.' },
  eternity: { name: 'Ewigkeitsreif', rarity: 3, short: 'WÄCHST', desc: 'Multi ×1.5, +0.5 je geschaffter Boss-Ebene.', growing: true, apply: (_c, r) => ({ x: 1.5 + r.grow }) },
  king: { name: 'Königsring', rarity: 3, short: '×2/MYTH', desc: 'Multi ×2 je mythischem Ring (auch sich selbst).', apply: (c) => ({ x: 2 ** c.mythics }) },
  singularity: { name: 'Singularität', rarity: 3, short: 'QUADRAT', desc: 'Quadriert den Multi-Faktor aller Ringe links davon.', apply: () => null },
  phoenix: { name: 'Phönixreif', rarity: 3, short: 'RETTUNG', desc: 'Scheiterst du an einer Ebene, gilt sie als geschafft. Der Ring verbrennt.' },
};

export const RING_PRICE = [5, 7, 9, 12];

export interface RingTrigger {
  index: number;
  text: string;
  p: number; // Punkte danach
  m: number; // Multi danach
}

const fmtX = (v: number) => `×${Math.round(v * 100) / 100}`;

/** Ringe von links nach rechts auf Punkte und Multi anwenden. */
export function applyRings(rings: RingInst[], ctx: RingCtx, points: number, mult: number, disabled = -1) {
  let p = points;
  let m = mult;
  let gold = 0;
  const triggers: RingTrigger[] = [];
  const opOf = (i: number, depth = 0): RingOp => {
    const r = rings[i];
    if (!r || i === disabled || depth > 1) return null;
    if (r.key === 'echo') return rings[i - 1]?.key === 'echo' || rings[i - 1]?.key === 'mirror' ? null : opOf(i - 1, depth + 1);
    if (r.key === 'mirror') return rings[i + 1]?.key === 'echo' || rings[i + 1]?.key === 'mirror' ? null : opOf(i + 1, depth + 1);
    if (r.key === 'voidRing') return { x: 1 + (ctx.ringSlots - rings.length) };
    if (r.key === 'golden') return i > 0 ? { x: 1.6 ** i } : null;
    return RINGS[r.key]?.apply?.(ctx, r) ?? null;
  };
  const startM = m;
  rings.forEach((r, i) => {
    let op = opOf(i);
    if (r.key === 'singularity' && i !== disabled) {
      const f = m / startM;
      op = f > 1 ? { x: f } : null;
    }
    if (!op) return;
    const parts: string[] = [];
    if (op.p) {
      p += op.p;
      parts.push(`${op.p > 0 ? '+' : ''}${op.p} P`);
    }
    if (op.m) {
      m += op.m;
      parts.push(`+${op.m} M`);
    }
    if (op.x && op.x !== 1) {
      m *= op.x;
      parts.push(fmtX(op.x));
    }
    if (op.gold) {
      gold += op.gold;
      parts.push(`+${op.gold} G`);
    }
    if (parts.length) triggers.push({ index: i, text: parts.join(' '), p: Math.max(0, Math.round(p)), m: Math.round(m * 100) / 100 });
  });
  return { points: p, mult: m, gold, triggers };
}
