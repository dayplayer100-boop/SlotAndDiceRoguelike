import {
  ARCHETYPES, BLIGHTS, ENEMIES, FACE_INFO, FACE_POOL, FLOORS_PER_ACT, META_UPGRADES, PACK_TIERS, RELICS,
  STORY_FLOORS, SYMBOL_BASE, SYMBOL_POOL, SYMBOLS,
} from './data';
import { fmt, fmtMult, safe } from './format';
import { applyRings, MAX_RING_SLOTS, RING_PRICE, RINGS, ringSellValue } from './rings';
import type {
  ArchetypeId, Combat, Die, Enemy, Face, FxEvent, GameState, Meta, PackKind, PackOption, ReelState, RingInst, Run,
  RunSummary, ShopItem, Sym,
} from './types';

export const SAVE_VERSION = 3;

// ================================================================ formulas

/** Combo multiplier by chain length: 1→1, 2→1.25, 3→1.75, 4→2.25, 5→3. */
export function comboMult(n: number): number {
  return [0, 1, 1.25, 1.75, 2.25, 3][Math.min(Math.max(n, 0), 5)];
}

export interface Chain {
  sym: Sym; // 'mult' only for a chain made purely of wilds (Wild Jackpot)
  n: number;
  wilds: number;
  start: number;
}

/** Group the payline into chains. Wilds join the chain on their left; leading wilds join the chain on their right. */
export function findChains(syms: Sym[]): Chain[] {
  const chains: Chain[] = [];
  let cur: Chain | null = null;
  let pending = 0;
  let pendingStart = 0;
  const flushPending = () => {
    if (pending > 0) chains.push({ sym: 'mult', n: pending, wilds: pending, start: pendingStart });
    pending = 0;
  };
  syms.forEach((s, i) => {
    if (s === 'blank') {
      if (cur) chains.push(cur);
      cur = null;
      flushPending();
      return;
    }
    if (s === 'mult') {
      if (cur) {
        cur.n++;
        cur.wilds++;
      } else {
        if (pending === 0) pendingStart = i;
        pending++;
      }
      return;
    }
    if (cur && cur.sym === s) {
      cur.n++;
      return;
    }
    if (cur) chains.push(cur);
    cur = { sym: s, n: 1 + pending, wilds: pending, start: pending > 0 ? pendingStart : i };
    pending = 0;
  });
  if (cur) chains.push(cur);
  flushPending();
  return chains;
}

export interface Hit {
  dmg: number; // per hit, already multiplied
  pierce: number; // fraction ignoring block
  count: number;
}

export interface PaylineResult {
  chains: Chain[];
  hits: Hit[];
  trueDmg: number;
  block: number;
  gold: number;
  poison: number;
  bleed: number;
  heal: number;
  respins: number;
  nudges: number;
  bonusCapAdd: number;
  crits: number;
  maxChain: number;
  edge: number;
  edgeConsumed: number;
  mult: number; // total damage multiplier applied this fire
  selfDmg: number;
  powerGain: number;
  chill: number;
  locks: number;
  statusMult: number;
  moonBlock: number;
  popups: { text: string; tone: FxEvent['tone']; big: boolean }[];
}

export interface PaylineCtx {
  relics: string[];
  edge: number;
  power: number;
  symLevels: Partial<Record<Sym, number>>;
  enemyMaxHp: number;
  pmult: number; // player multiplier (turn ×, permanent ×, relics, weak)
}

/**
 * Resolve the combat slot payline. Additive part first (flat values per chain), then the multiplicative part:
 * MULT = pmult × Π(gem chains) × Π(Lucky-7 jackpots). Dagger hits, Flame and Skull damage are × MULT.
 * See DEVELOPMENT_PROTOCOL.md §4 for every formula.
 */
export function resolvePayline(rawSyms: Sym[], ctx: PaylineCtx): PaylineResult {
  const has = (r: string) => ctx.relics.includes(r);
  const syms = has('blackHole') ? rawSyms.map((s) => (s === 'blank' ? 'mult' : s)) : rawSyms;
  const lvl = (s: Sym) => 1 + 0.5 * (ctx.symLevels[s] ?? 0);
  const wildBonus = has('wildHeart') ? 1 : 0.5;
  const chains = findChains(syms);
  const out: PaylineResult = {
    chains, hits: [], trueDmg: 0, block: 0, gold: 0, poison: 0, bleed: 0, heal: 0, respins: 0, nudges: 0, bonusCapAdd: 0,
    crits: 0, maxChain: 0, edge: ctx.edge, edgeConsumed: 0, mult: 1, popups: [],
    selfDmg: 0, powerGain: 0, chill: 0, locks: 0, statusMult: 1, moonBlock: 0,
  };
  const uniqueOnLine = new Set(syms.filter((x) => x !== 'blank')).size;
  let goldDouble = false;
  let chainMult = 1;
  const rawHits: { per: number; pierce: number; count: number }[] = [];
  let rawTrue = 0;
  const amount = (s: Sym, c: Chain, base: number) => base * lvl(s) * c.n * (comboMult(c.n) + wildBonus * c.wilds);

  for (const c of chains) {
    out.maxChain = Math.max(out.maxChain, c.n);
    if (c.n >= 2) out.popups.push({ text: `KOMBO x${c.n}!`, tone: c.n >= 3 ? 'crit' : 'info', big: c.n >= 3 });
    switch (c.sym) {
      case 'dagger': {
        const base = (SYMBOL_BASE.dagger + (has('whetstone') ? 1 : 0)) * lvl('dagger') + ctx.power;
        out.edge += c.n - c.wilds;
        if (c.n === 1) {
          rawHits.push({ per: base, pierce: 0, count: 1 });
        } else {
          const count = c.n + Math.floor(out.edge / 2);
          const per = Math.ceil(base * (1 + 0.25 * (c.n - 1) + wildBonus * c.wilds));
          rawHits.push({ per, pierce: has('serrated') ? 1 : 0.5, count });
          out.edgeConsumed += out.edge;
          out.popups.push({ text: `HAGEL ${count} TREFFER`, tone: 'dmg', big: c.n >= 3 });
          if (!has('infinityEdge')) out.edge = 0;
        }
        break;
      }
      case 'shield':
        out.block += amount('shield', c, SYMBOL_BASE.shield + (has('rivet') ? 1 : 0));
        break;
      case 'coin':
        out.gold += amount('coin', c, SYMBOL_BASE.coin) * (has('luckyCoin') ? 1.5 : 1);
        break;
      case 'poison':
        out.poison += amount('poison', c, SYMBOL_BASE.poison + (has('gland') ? 1 : 0));
        break;
      case 'bleed':
        out.bleed += amount('bleed', c, SYMBOL_BASE.bleed + (has('lancet') ? 1 : 0));
        break;
      case 'flame':
        rawTrue += amount('flame', c, SYMBOL_BASE.flame + (has('kindling') ? 2 : 0));
        break;
      case 'heart':
        out.heal += amount('heart', c, SYMBOL_BASE.heart) * (has('leech') ? 2 : 1);
        break;
      case 'gem': {
        const m = 1 + amount('gem', c, SYMBOL_BASE.gem);
        chainMult *= m;
        out.gold += c.n;
        out.popups.push({ text: `JUWEL ${fmtMult(m)}`, tone: 'mult', big: m >= 2 });
        break;
      }
      case 'skull':
        rawTrue += (amount('skull', c, has('executioner') ? 7 : SYMBOL_BASE.skull) / 100) * ctx.enemyMaxHp;
        break;
      case 'clover':
        out.respins += c.n;
        out.nudges += c.n;
        if (c.n >= 3 && has('cloverEngine')) {
          out.respins += 3;
          out.bonusCapAdd += 1;
          out.popups.push({ text: 'KLEE-MOTOR!', tone: 'heal', big: true });
        }
        break;
      case 'seven': {
        const need = has('jackpot') ? 2 : 3;
        if (c.n >= need) {
          const m = c.n >= 5 ? 7 : c.n >= 4 ? 5 : c.n >= 3 ? 3 : 2;
          chainMult *= m * lvl('seven');
          out.popups.push({ text: `JACKPOT ×${m * lvl('seven')}!`, tone: 'gold', big: true });
        } else {
          out.gold += SYMBOL_BASE.seven * c.n * lvl('seven');
        }
        break;
      }
      case 'bomb':
        rawTrue += amount('bomb', c, SYMBOL_BASE.bomb + (has('fuse') ? 3 : 0));
        if (!has('blastShield')) out.selfDmg += c.n - c.wilds;
        if (c.n >= 3 && has('supernova')) {
          chainMult *= 3;
          out.popups.push({ text: 'SUPERNOVA ×3!', tone: 'crit', big: true });
        }
        break;
      case 'bolt': {
        const per = Math.ceil((SYMBOL_BASE.bolt + (has('copperWire') ? 2 : 0)) * lvl('bolt') * (comboMult(c.n) + wildBonus * c.wilds));
        rawHits.push({ per, pierce: 1, count: c.n + (has('stormRod') ? 2 : 0) });
        out.popups.push({ text: `BLITZ ${c.n + (has('stormRod') ? 2 : 0)}×`, tone: 'crit', big: c.n >= 3 });
        break;
      }
      case 'star':
        out.powerGain += Math.round((c.n + (c.n >= 3 ? 1 : 0) + (has('starChart') ? 1 : 0)) * lvl('star'));
        break;
      case 'moon': {
        const b = amount('moon', c, SYMBOL_BASE.moon);
        out.block += b;
        out.moonBlock += b;
        out.heal += amount('moon', c, 1) * (has('nightcap') ? 2 : 1);
        break;
      }
      case 'ice':
        out.chill += Math.round(amount('ice', c, SYMBOL_BASE.ice) / comboMult(c.n)) + (has('frostCharm') ? 1 : 0);
        break;
      case 'key':
        out.locks += c.n;
        if (has('keyring')) out.nudges += c.n;
        if (c.n >= 3) out.respins += 2;
        break;
      case 'vortex': {
        const n = c.n + (has('maelstrom') ? 1 : 0);
        const m = n >= 3 ? 3 : n === 2 ? 2 : 1.5;
        out.statusMult *= m;
        out.popups.push({ text: `STRUDEL ×${m}`, tone: 'poison', big: m >= 3 });
        break;
      }
      case 'eye':
        out.edge += Math.round(amount('eye', c, SYMBOL_BASE.eye) * (has('thirdEye') ? 2 : 1));
        break;
      case 'tiara':
        out.gold += amount('tiara', c, SYMBOL_BASE.tiara) * (has('crownVault') ? 2 : 1);
        if (c.n >= 3) goldDouble = true;
        break;
      case 'bell':
        rawTrue += amount('bell', c, (has('bellRope') ? 4 : SYMBOL_BASE.bell) * uniqueOnLine);
        break;
      case 'mult':
        out.gold += Math.round(3 * c.n * (comboMult(c.n) + 0.5 * c.n));
        out.popups.push({ text: 'JOKER-JACKPOT!', tone: 'gold', big: c.n >= 3 });
        break;
      default:
        break;
    }
    if (c.n >= 3) out.crits++;
  }
  const M = safe(ctx.pmult * chainMult);
  out.mult = M;
  out.hits = rawHits.map((h) => ({ dmg: safe(Math.round(h.per * M)), pierce: h.pierce, count: h.count }));
  out.trueDmg = safe(Math.round(rawTrue * M));
  if (has('mirrorShield')) out.block *= M;
  if (has('philosopher')) {
    out.poison *= M;
    out.bleed *= M;
  }
  if (goldDouble) out.gold *= 2;
  out.moonBlock = safe(Math.round(out.moonBlock * (has('mirrorShield') ? M : 1)));
  out.block = safe(Math.round(out.block));
  out.gold = safe(Math.round(out.gold));
  out.poison = safe(Math.round(out.poison));
  out.bleed = safe(Math.round(out.bleed));
  out.heal = safe(Math.round(out.heal));
  if (out.crits > 0) out.popups.push({ text: 'KRIT!', tone: 'crit', big: true });
  if (M >= 1.5) out.popups.push({ text: `${fmtMult(M)} MULTI`, tone: 'mult', big: M >= 4 });
  return out;
}

/** Apply `count` hits of `dmg` (aggregated, O(1)) to a target with block. Returns HP damage dealt. */
export function applyHit(target: { hp: number; block: number }, dmg: number, pierce: number, count = 1): number {
  const total = safe(dmg * count);
  const pierced = Math.floor(total * pierce);
  const rest = total - pierced;
  const absorbed = Math.min(target.block, rest);
  target.block -= absorbed;
  const dealt = rest - absorbed + pierced;
  target.hp = safe(target.hp - dealt);
  return dealt;
}

export function ascensionMods(a: number) {
  return { hpMul: 1 + 0.12 * a, dmgAdd: Math.floor(a / 2), priceMul: a >= 3 ? 1.2 : 1, extraBlank: a >= 4 };
}

export function actOf(floor: number) {
  return Math.floor((floor - 1) / FLOORS_PER_ACT);
}

/** Endless depth: 0 during the story (acts 1–3), 1 = Endless Loop 1, … */
export function loopOf(floor: number) {
  return Math.max(0, actOf(floor) - 2);
}

export function stageName(floor: number) {
  const loop = loopOf(floor);
  return loop > 0 ? `Endlos ${loop}` : `Akt ${actOf(floor) + 1}`;
}

/** Exponential endless scaling (Balatro-style antes). */
export function endlessScaling(loop: number) {
  return { hp: 2.2 ** loop, dmg: 1.35 ** loop, block: 1.7 ** loop };
}

export function intentDamage(e: Enemy, v: number, asc: number) {
  return safe(Math.round((v + ascensionMods(asc).dmgAdd) * e.dmgMul * (e.charged ? 2 : 1)));
}

export function blightStacks(run: Run, id: string) {
  return run.blights.filter((b) => b === id).length;
}

export function computeScore(run: Run): number {
  const s = run.stats;
  const endlessBonus = Math.max(0, run.floor - STORY_FLOORS) * 15;
  return Math.floor(
    run.floor * 10 + s.enemiesKilled * 4 + s.highestCombo * 6 + s.bossesKilled * 30 + Math.min(s.goldEarned, 1e6) / 10 + endlessBonus,
  );
}

export function shardsFor(score: number, ascension: number, result: RunSummary['result']): number {
  const mul = result === 'victory' ? 2 : result === 'prestige' ? 1.5 : 1;
  return Math.floor((score / 12) * (1 + 0.15 * ascension) * mul);
}

export function visibleSym(c: Combat, i: number): Sym {
  const r = c.reels[i];
  if (r.forced) return r.forced;
  const strip = c.strips[i];
  return strip[((r.pos % strip.length) + strip.length) % strip.length];
}

export function symAt(c: Combat, i: number, offset: number): Sym {
  const strip = c.strips[i];
  const p = c.reels[i].pos + offset;
  return strip[((p % strip.length) + strip.length) % strip.length];
}

export function playerMult(run: Run, c: Combat): number {
  const has = (r: string) => run.relics.includes(r);
  return safe(
    c.turnMult * run.permMult * (has('crown') ? 2 : 1) * (has('goldenGun') ? 1 + run.gold / 100 : 1) * (c.playerWeak > 0 ? 0.75 : 1),
  );
}

export function faceScore(fc: Face): number {
  const w: Partial<Record<Face['kind'], number>> = {
    xmult: 10, skull: 8, infuse: 7, wild: 6, power: 5, clover: 5, seven: 5, gem: 5, reroll: 4, nudge: 3, lock: 3, blank: -5,
    bell: 6, eye: 5, vortex: 6, key: 4, bash: 5, bolt: 2, bomb: 1, ice: 3, star: 4,
  };
  return (w[fc.kind] ?? 0) + (fc.kind === 'xmult' ? fc.v / 10 : fc.v);
}

// ================================================================ state

export function defaultMeta(): Meta {
  return {
    shards: 0, totalShards: 0, unlockedArchetypes: ['rogue'], maxAscension: 0, packTier: 0, vitality: 0,
    runs: 0, bestFloor: 0, bestCombo: 0, prestiges: 0,
  };
}

export function initialState(seed = Date.now()): GameState {
  return { version: SAVE_VERSION, rng: seed | 0, meta: defaultMeta(), run: null, events: [], eventSeq: 0 };
}

export type Action =
  | { type: 'startRun'; archetype: ArchetypeId; ascension: number }
  | { type: 'abandonRun' }
  | { type: 'useDie'; index: number }
  | { type: 'slotDie'; index: number; reel: number }
  | { type: 'nudge'; reel: number; dir: 1 | -1 }
  | { type: 'toggleLock'; reel: number }
  | { type: 'respin' }
  | { type: 'fire' }
  | { type: 'endTurn' }
  | { type: 'collectReward' }
  | { type: 'visit'; node: 'shop' | 'forge' }
  | { type: 'skipNode' }
  | { type: 'nextFight'; elite: boolean }
  | { type: 'buy'; item: ShopItem['id'] }
  | { type: 'pickOption'; index: number }
  | { type: 'skipPack' }
  | { type: 'chooseDie'; dieId: string }
  | { type: 'chooseFace'; faceIndex: number }
  | { type: 'chooseReel'; reelId: string }
  | { type: 'chooseSymbol'; index: number }
  | { type: 'chooseSymType'; sym: Sym }
  | { type: 'cancelPending' }
  | { type: 'leaveShop' }
  | { type: 'forgeRest' }
  | { type: 'forgeFuseDice' }
  | { type: 'forgeFuseSymbol' }
  | { type: 'leaveForge' }
  | { type: 'prestige' }
  | { type: 'continueRun' }
  | { type: 'toMenu' }
  | { type: 'buyMeta'; what: 'archetype'; id: ArchetypeId }
  | { type: 'buyMeta'; what: 'tier' | 'vitality' }
  | { type: 'moveRing'; from: number; to: number }
  | { type: 'sellRing'; index: number }
  | { type: 'chooseRingReplace'; index: number }
  | { type: 'clearEvents'; upTo: number };

class Ctx {
  constructor(public s: GameState) {}
  rnd(): number {
    this.s.rng = (this.s.rng + 0x6d2b79f5) | 0;
    let t = this.s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n: number): number {
    return Math.floor(this.rnd() * n);
  }
  pick<T>(a: T[]): T {
    return a[this.int(a.length)];
  }
  emit(e: Omit<FxEvent, 'id'>) {
    this.s.eventSeq++;
    this.s.events.push({ id: this.s.eventSeq, ...e });
    if (this.s.events.length > 30) this.s.events.splice(0, this.s.events.length - 30);
  }
  get run(): Run {
    if (!this.s.run) throw new Error('no run');
    return this.s.run;
  }
  has(r: string) {
    return this.run.relics.includes(r);
  }
  nid(prefix: string) {
    this.run.idSeq++;
    return `${prefix}${this.run.idSeq}`;
  }
}

export function reduce(state: GameState, action: Action): GameState {
  if (action.type === 'clearEvents') {
    return { ...state, events: state.events.filter((e) => e.id > action.upTo) };
  }
  const s = structuredClone(state);
  const x = new Ctx(s);
  try {
    handle(x, action);
  } catch (e) {
    if ((e as Error).message === 'invalid') return state;
    throw e;
  }
  return s;
}

function invalid(): never {
  throw new Error('invalid');
}

function handle(x: Ctx, a: Action) {
  const s = x.s;
  switch (a.type) {
    case 'startRun':
      return startRun(x, a.archetype, a.ascension);
    case 'abandonRun':
      if (!s.run || s.run.summary) invalid();
      return finishRun(x, 'death', 'Aufgegeben');
    case 'toMenu':
      if (s.run && !s.run.summary) invalid();
      s.run = null;
      return;
    case 'buyMeta':
      return buyMeta(x, a);
    default:
      break;
  }
  const run = x.run;
  switch (a.type) {
    case 'moveRing': {
      if (run.summary || a.from === a.to || !run.rings[a.from] || a.to < 0 || a.to >= run.rings.length) invalid();
      const [r] = run.rings.splice(a.from, 1);
      run.rings.splice(a.to, 0, r);
      return;
    }
    case 'sellRing': {
      const r = run.rings[a.index];
      if (run.summary || !r) invalid();
      run.rings.splice(a.index, 1);
      gainGold(x, ringSellValue(r.key));
      x.emit({ kind: 'popup', text: `VERKAUFT +${ringSellValue(r.key)} G`, tone: 'gold', target: 'center' });
      return;
    }
    case 'chooseRingReplace': {
      const p = run.pending;
      if (!p || p.kind !== 'ringReplace' || !run.rings[a.index]) invalid();
      gainGold(x, ringSellValue(run.rings[a.index].key));
      run.rings[a.index] = newRing(x, p.ring);
      run.pending = null;
      if (p.fromPack) finishPack(x);
      return;
    }
    case 'useDie':
      return useDie(x, a.index);
    case 'slotDie':
      return slotDie(x, a.index, a.reel);
    case 'nudge': {
      const c = combat(x);
      const r = c.reels[a.reel];
      if (!r || c.fired || c.nudges <= 0 || r.forced || r.locked) invalid();
      r.pos = (r.pos + a.dir + c.strips[a.reel].length) % c.strips[a.reel].length;
      c.nudges--;
      c.nudgesUsed++;
      growRings(x, 'tinkerer', 0.1);
      return;
    }
    case 'toggleLock': {
      const c = combat(x);
      const r = c.reels[a.reel];
      if (!r || c.fired) invalid();
      if (r.locked) {
        r.locked = false;
        c.locks++;
      } else {
        if (c.locks <= 0) invalid();
        r.locked = true;
        c.locks--;
      }
      return;
    }
    case 'respin': {
      const c = combat(x);
      if (c.fired || c.respins <= 0) invalid();
      c.respins--;
      spinReels(x, c, false);
      return;
    }
    case 'fire':
      return fire(x);
    case 'endTurn':
      return endTurn(x);
    case 'collectReward':
      return collectReward(x);
    case 'visit':
      if (run.screen !== 'crossroads') invalid();
      if (a.node === 'shop') return goTo(x, 'shop');
      run.forgeUsed = false;
      return goTo(x, 'forge');
    case 'skipNode':
      if (run.screen !== 'crossroads') invalid();
      return goTo(x, 'path');
    case 'nextFight': {
      if (run.screen !== 'path') invalid();
      run.floor++;
      return startCombat(x, a.elite);
    }
    case 'buy':
      return buy(x, a.item);
    case 'pickOption':
      return pickOption(x, a.index);
    case 'skipPack':
      if (run.screen !== 'pack') invalid();
      run.pack = null;
      run.pending = null;
      return goTo(x, run.packReturn);
    case 'chooseDie':
      return chooseDie(x, a.dieId);
    case 'chooseFace':
      return chooseFace(x, a.faceIndex);
    case 'chooseReel':
      return chooseReel(x, a.reelId);
    case 'chooseSymbol':
      return chooseSymbol(x, a.index);
    case 'chooseSymType':
      return fuseSymbol(x, a.sym);
    case 'cancelPending': {
      const p = run.pending;
      if (p?.kind === 'ringReplace' && !p.fromPack) {
        // refund a pedestal purchase that found no free slot
        const item = run.shop.find((i) => i.ring === p.ring && i.sold);
        if (item) {
          item.sold = false;
          run.gold += item.price;
        }
      }
      run.pending = null;
      return;
    }
    case 'leaveShop':
      if (run.screen !== 'shop') invalid();
      run.pending = null;
      return goTo(x, 'path');
    case 'forgeRest':
      if (run.screen !== 'forge' || run.forgeUsed) invalid();
      heal(x, Math.ceil(run.maxHp * 0.35));
      run.forgeUsed = true;
      return;
    case 'forgeFuseDice':
      if (run.screen !== 'forge' || run.forgeUsed || run.dice.length < 2) invalid();
      run.pending = { kind: 'fuseDice' };
      return;
    case 'forgeFuseSymbol':
      if (run.screen !== 'forge' || run.forgeUsed || fusableSymbols(run).length === 0) invalid();
      run.pending = { kind: 'fuseSymbol' };
      return;
    case 'leaveForge':
      if (run.screen !== 'forge') invalid();
      run.pending = null;
      return goTo(x, 'path');
    case 'prestige':
      if (run.screen !== 'bossCleared') invalid();
      return finishRun(x, run.floor >= STORY_FLOORS ? 'victory' : 'prestige', null);
    case 'continueRun':
      if (run.screen !== 'bossCleared') invalid();
      if (run.floor >= STORY_FLOORS) run.endless = true;
      return goTo(x, 'crossroads');
    default:
      return;
  }
}

function combat(x: Ctx): Combat {
  const c = x.run.combat;
  if (!c || x.run.screen !== 'combat') invalid();
  return c;
}

// ================================================================ run lifecycle

function startRun(x: Ctx, id: ArchetypeId, ascension: number) {
  const s = x.s;
  if (s.run && !s.run.summary) invalid();
  if (!s.meta.unlockedArchetypes.includes(id) || ascension < 0 || ascension > s.meta.maxAscension) invalid();
  const def = ARCHETYPES[id];
  const hp = def.hp + s.meta.vitality * 5 - (ascension >= 5 ? 6 : 0);
  s.run = {
    archetype: id, ascension, floor: 1, hp, maxHp: hp, gold: def.gold,
    dice: [], reels: [], relics: [...def.relics], rings: [], ringSlots: 4, symLevels: {}, permMult: 1, blights: [], endless: false,
    screen: 'combat', combat: null, shop: [], forgeUsed: false, pack: null,
    packReturn: 'crossroads', pending: null, reward: null, idSeq: 0, summary: null,
    stats: {
      damageDealt: 0, highestCombo: 0, highestHit: 0, highestMult: 1, goldEarned: 0, enemiesKilled: 0, bossesKilled: 0, turns: 0, crits: 0,
      packsOpened: 0, ringsTriggered: 0,
    },
  };
  for (const faces of def.dice) s.run.dice.push({ id: x.nid('d'), faces: faces.map((fc) => ({ ...fc })), level: 0 });
  for (const strip of def.reels) s.run.reels.push({ id: x.nid('r'), strip: [...strip] });
  s.meta.runs++;
  startCombat(x, false);
}

export function isBossFloor(floor: number) {
  return floor % FLOORS_PER_ACT === 0;
}

function startCombat(x: Ctx, elite: boolean) {
  const run = x.run;
  const act = actOf(run.floor);
  const loop = loopOf(run.floor);
  const pos = ((run.floor - 1) % FLOORS_PER_ACT) + 1;
  if (loop > 0 && pos === 1) {
    const b = x.pick(Object.keys(BLIGHTS));
    run.blights.push(b);
    x.emit({ kind: 'popup', text: `FLUCH: ${BLIGHTS[b].name.toUpperCase()}`, tone: 'hurt', target: 'center', big: true });
  }
  const kind: Enemy['kind'] = isBossFloor(run.floor) ? 'boss' : elite ? 'elite' : 'normal';
  const def = x.pick(ENEMIES[act % 3][kind]);
  const mods = ascensionMods(run.ascension);
  const sc = endlessScaling(loop);
  const hp = safe(Math.round(def.hp * (kind === 'boss' ? 1 : 1 + 0.06 * (pos - 1)) * mods.hpMul * sc.hp * (1 + 0.15 * blightStacks(run, 'giant'))));
  const plated = blightStacks(run, 'plated');
  const enemy: Enemy = {
    key: def.name, name: def.name, sprite: def.sprite, tint: def.tint ?? null, hp, maxHp: hp,
    block: Math.round(hp * 0.12 * plated), poison: 0, bleed: 0, charged: blightStacks(run, 'swift') > 0, chill: 0,
    intents: def.intents.map((i) => ({ ...i })), intentIdx: 0, kind,
    dmgMul: sc.dmg * (1 + 0.2 * blightStacks(run, 'enraged')), blockMul: sc.block * (1 + 0.3 * blightStacks(run, 'armored')),
  };
  const strips = run.reels.map((r) => (mods.extraBlank ? [...r.strip, 'blank' as Sym] : [...r.strip]));
  for (let i = 0; i < blightStacks(run, 'jammer'); i++) {
    strips[x.int(strips.length)].push('blank');
    strips[x.int(strips.length)].push('blank');
  }
  run.combat = {
    enemy, turn: 0, dice: [], strips, reels: strips.map(() => ({ pos: 0, locked: false, forced: null })),
    locks: 0, nudges: 0, respins: 0, fired: false, bonusFires: 0, bonusCap: 2, edge: x.has('sharpMind') ? 3 : 0, power: 0, turnMult: 1,
    firesThisCombat: 0, nudgesUsed: 0, playerBlock: x.has('warChest') ? Math.min(50, Math.floor(run.gold * 0.2)) : 0, playerPoison: 2 * blightStacks(run, 'toxic'), playerWeak: blightStacks(run, 'cursed'), rollKey: 0, spinKey: 0,
    log: [`${def.name} erscheint!`],
  };
  run.screen = 'combat';
  startPlayerTurn(x);
}

function spinReels(x: Ctx, c: Combat, all: boolean) {
  c.reels.forEach((r: ReelState, i) => {
    if (all) {
      r.locked = false;
      r.forced = null;
    }
    if (r.locked || r.forced) return;
    r.pos = x.int(c.strips[i].length);
  });
  c.spinKey++;
}

function rollDice(x: Ctx, c: Combat, onlyUnused = false, except = -1) {
  if (onlyUnused) {
    c.dice.forEach((d, i) => {
      if (d.used || i === except) return;
      const die = x.run.dice.find((dd) => dd.id === d.dieId);
      if (die) d.face = { ...x.pick(die.faces) };
    });
  } else {
    c.dice = x.run.dice.map((d: Die) => ({ dieId: d.id, face: { ...x.pick(d.faces) }, used: false }));
  }
  c.rollKey++;
}

function startPlayerTurn(x: Ctx) {
  const run = x.run;
  const c = run.combat!;
  c.turn++;
  run.stats.turns++;
  c.playerBlock = x.has('barricade') ? Math.floor(c.playerBlock / 2) : 0;
  if (c.playerPoison > 0) {
    run.hp -= c.playerPoison;
    x.emit({ kind: 'popup', text: `-${fmt(c.playerPoison)} GIFT`, tone: 'poison', target: 'player' });
    c.playerPoison--;
    if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', 'Gift');
  }
  c.locks = Math.max(0, 1 + (x.has('clamp') ? 1 : 0) - blightStacks(run, 'sealed'));
  c.nudges = Math.max(0, 1 + (x.has('gear') ? 1 : 0) - blightStacks(run, 'rusted'));
  c.respins = Math.max(0, 1 + (x.has('secondWind') ? 1 : 0) + (x.has('chronos') ? 1 : 0) - blightStacks(run, 'hexed'));
  c.fired = false;
  c.bonusFires = 0;
  c.bonusCap = 2 + (x.has('echo') ? 2 : 0) + (x.has('chronos') ? 1 : 0);
  c.turnMult = 1;
  rollDice(x, c);
  spinReels(x, c, true);
}

function heal(x: Ctx, v: number) {
  const run = x.run;
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + v);
  if (run.hp > before) x.emit({ kind: 'popup', text: `+${fmt(run.hp - before)} LP`, tone: 'heal', target: 'player' });
}

function gainGold(x: Ctx, v: number) {
  x.run.gold = safe(x.run.gold + v);
  x.run.stats.goldEarned = safe(x.run.stats.goldEarned + v);
}

function dealToEnemy(x: Ctx, dmg: number, pierce: number, count = 1): number {
  const c = x.run.combat!;
  const dealt = applyHit(c.enemy, dmg, pierce, count);
  x.run.stats.damageDealt = safe(x.run.stats.damageDealt + dealt);
  return dealt;
}

function useDie(x: Ctx, index: number) {
  const run = x.run;
  const c = combat(x);
  const d = c.dice[index];
  if (!d || d.used) invalid();
  d.used = true;
  const v = d.face.v;
  const pm = playerMult(run, c);
  const pop = (text: string, tone: FxEvent['tone'], target: FxEvent['target'] = 'center') => x.emit({ kind: 'popup', text, tone, target });
  switch (d.face.kind) {
    case 'atk': {
      const dealt = dealToEnemy(x, safe(Math.round((v + (x.has('loaded') ? 2 : 0)) * pm)), 0);
      pop(`-${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'fire': {
      const dealt = dealToEnemy(x, safe(Math.round(v * pm)), 1);
      pop(`-${fmt(dealt)} FEUER`, 'dmg', 'enemy');
      break;
    }
    case 'skull': {
      const dealt = dealToEnemy(x, safe(Math.round(c.enemy.maxHp * (v / 100) * pm)), 1);
      pop(`HINRICHTUNG -${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'blk':
      c.playerBlock += v;
      pop(`+${v} BLK`, 'block', 'player');
      break;
    case 'gold':
    case 'gem':
      gainGold(x, v);
      pop(`+${v} G`, 'gold', 'player');
      break;
    case 'seven':
      gainGold(x, 7);
      pop('+7 G', 'gold', 'player');
      break;
    case 'poison':
      c.enemy.poison += v;
      pop(`+${v} GIFT`, 'poison', 'enemy');
      break;
    case 'bleed':
      c.enemy.bleed += v;
      pop(`+${v} BLUT`, 'dmg', 'enemy');
      break;
    case 'heal':
      heal(x, v);
      break;
    case 'wild':
      c.respins++;
      pop('+1 NACHDREH', 'info');
      break;
    case 'clover':
      c.respins++;
      c.nudges++;
      pop('+1 NACHDREH +1 STUPS', 'heal');
      break;
    case 'nudge':
      c.nudges++;
      pop('+1 STUPS', 'info');
      break;
    case 'lock':
      c.locks++;
      pop('+1 HALTEN', 'info');
      break;
    case 'xmult':
      c.turnMult = safe(c.turnMult * (1 + v / 100));
      pop(`ZUG ${fmtMult(c.turnMult)}`, 'mult');
      break;
    case 'power':
      c.power += v;
      pop(`+${v} KRAFT`, 'dmg', 'player');
      break;
    case 'reroll':
      rollDice(x, c, true, index);
      pop('NEUWURF!', 'info');
      break;
    case 'bomb': {
      const dealt = dealToEnemy(x, safe(Math.round(v * pm)), 1);
      pop(`BUMM -${fmt(dealt)}`, 'dmg', 'enemy');
      if (!x.has('blastShield')) {
        run.hp -= 1;
        pop('-1 LP', 'hurt', 'player');
        if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', 'Eigene Explosion');
      }
      break;
    }
    case 'bolt': {
      const dealt = dealToEnemy(x, safe(Math.round(v * pm)), 1, 2);
      pop(`BLITZ -${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'star':
      c.power += 1;
      c.turnMult = safe(c.turnMult * (1 + v / 100));
      pop(`+1 KRAFT · ZUG ${fmtMult(c.turnMult)}`, 'mult');
      break;
    case 'moon':
      c.playerBlock += v;
      heal(x, Math.ceil(v / 2));
      pop(`+${v} BLK`, 'block', 'player');
      break;
    case 'ice':
      c.enemy.chill = (c.enemy.chill ?? 0) + v;
      pop(`+${v} FROST`, 'block', 'enemy');
      break;
    case 'key':
      c.locks++;
      c.respins++;
      pop('+1 HALTEN +1 NACHDREH', 'info');
      break;
    case 'vortex':
      c.enemy.poison = safe(Math.round(c.enemy.poison * 1.5));
      c.enemy.bleed = safe(Math.round(c.enemy.bleed * 1.5));
      pop('STRUDEL ×1.5', 'poison', 'enemy');
      break;
    case 'eye':
      c.edge += v;
      pop(`+${v} SCHÄRFE`, 'dmg', 'player');
      break;
    case 'tiara': {
      const g = run.gold >= 100 ? v * 2 : v;
      gainGold(x, g);
      pop(`+${g} G`, 'gold', 'player');
      break;
    }
    case 'bell': {
      const uniq = new Set(c.reels.map((_, i) => visibleSym(c, i)).filter((y) => y !== 'blank')).size;
      const dealt = dealToEnemy(x, safe(Math.round(v * uniq * pm)), 1);
      pop(`DONG -${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'bash': {
      const dealt = dealToEnemy(x, safe(Math.round(c.playerBlock * pm)), 0);
      pop(`SCHILDSCHLAG -${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'infuse': {
      const candidates = run.reels.map((r, i) => ({ r, i })).filter(({ r }) => r.strip.includes('blank') && r.strip.length > 3);
      if (candidates.length > 0) {
        const { r, i } = x.pick(candidates);
        r.strip.splice(r.strip.indexOf('blank'), 1);
        const cs = c.strips[i];
        if (cs.includes('blank') && cs.length > 3) {
          cs.splice(cs.indexOf('blank'), 1);
          c.reels[i].pos %= cs.length;
        }
        pop(`WALZE ${i + 1}: NIETE ENTFERNT`, 'mult');
      } else {
        const i = x.int(run.reels.length);
        run.reels[i].strip.push('gem');
        c.strips[i].push('gem');
        pop(`WALZE ${i + 1}: +JUWEL`, 'mult');
      }
      break;
    }
    default:
      break;
  }
  checkEnemyDeath(x);
}

function slotDie(x: Ctx, index: number, reel: number) {
  const run = x.run;
  const c = combat(x);
  const d = c.dice[index];
  const r = c.reels[reel];
  const sym = d ? FACE_INFO[d.face.kind].slot : null;
  if (!d || d.used || !r || !sym || c.fired) invalid();
  d.used = true;
  r.forced = sym;
  if (d.face.kind === 'infuse' || x.has('infuser')) {
    run.reels[reel].strip.push(sym);
    c.strips[reel].push(sym);
    x.emit({ kind: 'popup', text: `INFUNDIERT! +${SYMBOLS[sym].name.toUpperCase()}`, tone: 'mult', target: 'center' });
  } else {
    x.emit({ kind: 'popup', text: 'ERZWUNGEN!', tone: 'info', target: 'center' });
  }
}

function fire(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (c.fired) invalid();
  const syms = c.reels.map((_, i) => visibleSym(c, i));
  const res = resolvePayline(syms, {
    relics: run.relics, edge: c.edge, power: c.power, symLevels: run.symLevels, enemyMaxHp: c.enemy.maxHp, pmult: playerMult(run, c),
  });
  // statuses first so this fire's daggers already profit from fresh Bleed
  c.enemy.poison = safe(Math.round((c.enemy.poison + res.poison) * res.statusMult));
  c.enemy.bleed = safe(Math.round((c.enemy.bleed + res.bleed) * res.statusMult));
  if (res.chill > 0) {
    c.enemy.chill = (c.enemy.chill ?? 0) + res.chill;
    x.emit({ kind: 'popup', text: `+${res.chill} FROST`, tone: 'block', target: 'enemy' });
  }
  const hits = res.hits.map((h) => ({ ...h, dmg: safe(h.dmg + c.enemy.bleed) }));
  // ---- ring rail: left-to-right on the damage pool of this fire
  const hitCount = hits.reduce((n, h) => n + h.count, 0) + (res.trueDmg > 0 ? 1 : 0);
  const base = safe(hits.reduce((n, h) => n + h.dmg * h.count, 0) + res.trueDmg);
  let trueDmg = res.trueDmg;
  let ringBonus = 0;
  let rr0 = 0;
  let cascade = 0;
  if (run.rings.length > 0) {
    const uniq = new Set(run.reels.flatMap((r) => r.strip).filter((s2) => s2 !== 'blank')).size;
    const rr = applyRings(run.rings, {
      firstFire: c.firesThisCombat === 0,
      hpRatio: run.hp / run.maxHp,
      respins: c.respins,
      gold: run.gold,
      uniqueSyms: uniq,
      payline: syms,
      diceSum: c.dice.reduce((n, d) => n + d.face.v, 0),
      chains: res.chains.map((ch) => ch.n),
      block: c.playerBlock + res.block,
      enemyPoison: c.enemy.poison,
      enemyBleed: c.enemy.bleed,
      enemyChill: c.enemy.chill ?? 0,
      floor: run.floor,
      turn: c.turn,
      power: c.power,
      rand: x.rnd(),
      ringSlots: run.ringSlots,
    }, base, hitCount);
    if (rr.selfHeal > 0) heal(x, rr.selfHeal);
    rr.triggers.forEach((t, k) => x.emit({ kind: 'ring', ring: t.index, text: t.text, delay: k * 200 }));
    run.stats.ringsTriggered += rr.triggers.length;
    cascade = Math.min(8, rr.triggers.length) * 200;
    if (base > 0) {
      for (const h of hits) h.dmg = safe(Math.round(h.dmg * rr.factor));
      trueDmg = safe(Math.round(trueDmg * rr.factor));
    } else {
      ringBonus = rr.damage;
    }
    rr0 = rr.selfDamage;
    if (rr.selfDamage > 0) {
      run.hp -= rr.selfDamage;
      x.emit({ kind: 'popup', text: `-${rr.selfDamage} PAKT`, tone: 'hurt', target: 'player' });
    }
    if (res.mult * rr.factor > run.stats.highestMult) run.stats.highestMult = safe(res.mult * rr.factor);
  }
  c.firesThisCombat++;
  let total = 0;
  for (const h of hits) {
    total = safe(total + dealToEnemy(x, h.dmg, h.pierce, h.count));
    if (h.pierce > 0 && x.has('venom')) c.enemy.poison = safe(c.enemy.poison + h.count);
  }
  if (trueDmg > 0) total = safe(total + dealToEnemy(x, trueDmg, 1));
  if (ringBonus > 0) total = safe(total + dealToEnemy(x, ringBonus, 0));
  if (res.moonBlock > 0 && x.has('eclipse')) total = safe(total + dealToEnemy(x, res.moonBlock, 1));
  const selfDmg = res.selfDmg + blightStacks(run, 'thorny');
  if (selfDmg > 0) {
    run.hp -= selfDmg;
    x.emit({ kind: 'popup', text: `-${selfDmg} LP`, tone: 'hurt', target: 'player' });
  }
  if (res.powerGain > 0) {
    c.power += res.powerGain;
    x.emit({ kind: 'popup', text: `+${res.powerGain} KRAFT`, tone: 'dmg', target: 'player' });
  }
  if (res.locks > 0) c.locks += res.locks;
  c.edge = res.edge;
  if (res.edgeConsumed > 0 && x.has('midas')) gainGold(x, res.edgeConsumed);
  c.playerBlock = safe(c.playerBlock + res.block);
  if (res.gold) gainGold(x, res.gold);
  if (res.heal) heal(x, res.heal);
  c.respins += res.respins;
  c.nudges += res.nudges;
  c.bonusCap += res.bonusCapAdd;
  run.stats.highestCombo = Math.max(run.stats.highestCombo, res.maxChain);
  run.stats.highestHit = Math.max(run.stats.highestHit, total);
  run.stats.highestMult = Math.max(run.stats.highestMult, res.mult);
  run.stats.crits += res.crits;
  for (const p of res.popups) x.emit({ kind: 'popup', text: p.text, tone: p.tone, target: 'center', big: p.big });
  if (total > 0) x.emit({ kind: 'popup', text: `-${fmt(total)}`, tone: 'dmg', target: 'enemy', big: total >= 15, delay: cascade });
  if (res.block > 0) x.emit({ kind: 'popup', text: `+${fmt(res.block)} BLK`, tone: 'block', target: 'player' });
  if (res.gold > 0) x.emit({ kind: 'popup', text: `+${fmt(res.gold)} G`, tone: 'gold', target: 'player' });
  if (res.poison > 0) x.emit({ kind: 'popup', text: `+${fmt(res.poison)} GIFT`, tone: 'poison', target: 'enemy' });
  const bigHit = total >= Math.max(15, c.enemy.maxHp * 0.2);
  if (bigHit || res.crits > 0) x.emit({ kind: 'shake', big: total >= c.enemy.maxHp * 0.35 || res.crits > 1, delay: cascade });
  if (res.crits > 0) {
    if (x.has('bell')) heal(x, 4);
    if (x.has('ascendant')) run.permMult = safe(run.permMult * 1.05 ** res.crits);
    growRings(x, 'infinity', 0.25 * res.crits);
  }
  if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', rr0 > 0 ? 'Blutpakt' : 'Eigene Explosion');
  c.log.unshift(`${syms.join(' ')} → ${fmt(total)} Schaden`);
  c.log.length = Math.min(c.log.length, 6);
  c.reels.forEach((r) => (r.forced = null));
  if (checkEnemyDeath(x)) return;
  if (res.crits > 0 && c.bonusFires < c.bonusCap) {
    c.bonusFires++;
    spinReels(x, c, false);
  } else {
    c.fired = true;
  }
}

function checkEnemyDeath(x: Ctx): boolean {
  const run = x.run;
  const c = run.combat;
  if (!c || c.enemy.hp > 0) return false;
  c.enemy.hp = 0;
  run.stats.enemiesKilled++;
  if (c.enemy.kind === 'boss') run.stats.bossesKilled++;
  x.emit({ kind: 'shake', big: true });
  x.emit({ kind: 'popup', text: 'K.O.!', tone: 'crit', target: 'enemy', big: true });
  const g = c.enemy.kind === 'boss' ? 60 + run.floor * 2 : c.enemy.kind === 'elite' ? 30 + run.floor * 2 : 12 + run.floor * 2 + x.int(6);
  const glass = run.rings.findIndex((r) => r.key === 'glass');
  if (glass >= 0 && x.rnd() < 0.15) {
    run.rings.splice(glass, 1);
    x.emit({ kind: 'popup', text: 'GLASKANONE ZERBROCHEN!', tone: 'hurt', target: 'center', big: true });
  }
  const freePack: PackKind = c.enemy.kind === 'boss' ? 'relic' : c.enemy.kind === 'elite' ? 'mythic' : x.rnd() < 0.5 ? 'dice' : 'reel';
  run.reward = { gold: Math.round(g * Math.max(0.2, 1 - 0.2 * blightStacks(run, 'greedy'))), freePack };
  growRings(x, 'bountyRing', 0.1);
  if (c.enemy.kind === 'boss') growRings(x, 'eternity', 0.5);
  run.screen = 'reward';
  return true;
}

function endTurn(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (!c.fired) {
    fire(x);
    if (run.screen !== 'combat') return;
  }
  const e = c.enemy;
  if (c.playerWeak > 0) c.playerWeak--;
  if (e.poison > 0) {
    const ticks = x.has('catalyst') ? 2 : 1;
    const dmg = safe(e.poison * ticks);
    e.hp = safe(e.hp - dmg);
    run.stats.damageDealt = safe(run.stats.damageDealt + dmg);
    x.emit({ kind: 'popup', text: `-${fmt(dmg)} GIFT`, tone: 'poison', target: 'enemy' });
    e.poison = Math.max(0, e.poison - 1);
    if (checkEnemyDeath(x)) return;
  }
  if (e.bleed > 0 && !x.has('hemorrhage')) e.bleed--;
  const chill = e.chill ?? 0;
  e.block = 0;
  const regen = blightStacks(run, 'regen');
  if (regen > 0) e.hp = Math.min(e.maxHp, safe(e.hp + Math.round(e.maxHp * 0.03 * regen)));
  const intent = e.intents[e.intentIdx];
  const player = { hp: run.hp, block: c.playerBlock };
  const attack = (v: number, hits: number) => {
    const per = Math.round(intentDamage(e, v, run.ascension) * Math.max(0.4, 1 - 0.1 * chill));
    e.charged = false;
    const blockBefore = player.block;
    const total = applyHit(player, per, 0, hits);
    const blocked = Math.min(blockBefore, per * hits);
    if (blocked > 0 && x.has('thornMail')) {
      const back = dealToEnemy(x, Math.round(blocked / 2), 1);
      x.emit({ kind: 'popup', text: `DORNEN -${fmt(back)}`, tone: 'dmg', target: 'enemy' });
    }
    const vamp = blightStacks(run, 'vampiric');
    if (vamp > 0 && total > 0) e.hp = Math.min(e.maxHp, safe(e.hp + Math.round(total * 0.25 * vamp)));
    x.emit({ kind: 'popup', text: total > 0 ? `-${fmt(total)}` : 'GEBLOCKT!', tone: 'hurt', target: 'player', big: total >= 12 });
    if (total > 0) x.emit({ kind: 'flash' });
    if (total >= 12) x.emit({ kind: 'shake', big: total >= 20 });
  };
  const blockAmt = (v: number) => safe(Math.round((v + ascensionMods(run.ascension).dmgAdd) * e.blockMul));
  switch (intent.type) {
    case 'attack':
      attack(intent.v, intent.hits + (intent.hits > 1 ? blightStacks(run, 'frenzied') : 0));
      break;
    case 'block':
      e.block += blockAmt(intent.v);
      break;
    case 'attackBlock':
      attack(intent.v, 1);
      e.block += blockAmt(intent.b);
      break;
    case 'charge':
      e.charged = true;
      x.emit({ kind: 'popup', text: 'LÄDT AUF!', tone: 'crit', target: 'enemy' });
      break;
    case 'heal': {
      const v = Math.round(e.maxHp * (intent.v / 100) * 0.8);
      e.hp = Math.min(e.maxHp, safe(e.hp + v));
      x.emit({ kind: 'popup', text: `+${fmt(v)}`, tone: 'heal', target: 'enemy' });
      break;
    }
    case 'steal': {
      const v = Math.min(run.gold, Math.round(intent.v * Math.sqrt(e.dmgMul)));
      run.gold -= v;
      x.emit({ kind: 'popup', text: v > 0 ? `-${fmt(v)} G GESTOHLEN` : 'NICHTS ZU HOLEN', tone: 'gold', target: 'player' });
      break;
    }
    case 'debuff':
      if (intent.debuff === 'weak') c.playerWeak += intent.v;
      if (intent.debuff === 'poison') c.playerPoison += Math.round((intent.v + Math.floor(ascensionMods(run.ascension).dmgAdd / 2)) * Math.sqrt(e.dmgMul));
      if (intent.debuff === 'jam') {
        for (let i = 0; i < intent.v; i++) c.strips[x.int(c.strips.length)].push('blank');
        x.emit({ kind: 'popup', text: `BLOCKIERT +${intent.v} NIETE`, tone: 'hurt', target: 'center' });
      }
      break;
  }
  run.hp = player.hp;
  c.playerBlock = player.block;
  if (chill > 0 && !x.has('glacier')) e.chill = chill - 1;
  if (checkEnemyDeath(x)) return;
  e.intentIdx = (e.intentIdx + 1) % e.intents.length;
  if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', e.name);
  startPlayerTurn(x);
}

function goTo(x: Ctx, screen: Run['screen']) {
  const run = x.run;
  if (screen === 'shop') run.shop = makeShop(x);
  run.screen = screen;
}

function collectReward(x: Ctx) {
  const run = x.run;
  if (run.screen !== 'reward' || !run.reward) invalid();
  gainGold(x, run.reward.gold);
  if (x.has('piggyBank')) {
    const interest = Math.min(25, Math.floor(run.gold * 0.1));
    if (interest > 0) {
      gainGold(x, interest);
      x.emit({ kind: 'popup', text: `ZINSEN +${interest} G`, tone: 'gold', target: 'center' });
    }
  }
  const wasBoss = run.combat?.enemy.kind === 'boss';
  const pack = run.reward.freePack;
  run.reward = null;
  run.combat = null;
  const next = wasBoss ? 'bossCleared' : 'crossroads';
  if (pack) {
    openPack(x, pack, next);
    if (run.pack && run.pack.options.length > 0) return;
  }
  goTo(x, next);
}

function finishRun(x: Ctx, result: RunSummary['result'], killedBy: string | null) {
  const s = x.s;
  const run = x.run;
  if (result === 'death') run.hp = Math.max(0, run.hp);
  const score = computeScore(run);
  const shards = shardsFor(score, run.ascension, result);
  let ascUnlocked: number | null = null;
  if (result !== 'death' && run.ascension === s.meta.maxAscension && s.meta.maxAscension < 10) {
    s.meta.maxAscension++;
    ascUnlocked = s.meta.maxAscension;
  }
  s.meta.shards += shards;
  s.meta.totalShards += shards;
  s.meta.bestFloor = Math.max(s.meta.bestFloor, run.floor);
  s.meta.bestCombo = Math.max(s.meta.bestCombo, run.stats.highestCombo);
  if (result !== 'death') s.meta.prestiges++;
  run.summary = {
    result, floor: run.floor, score, shards, ascensionUnlocked: ascUnlocked, stats: { ...run.stats },
    archetype: run.archetype, ascension: run.ascension, killedBy, endless: run.endless,
  };
  run.combat = null;
  run.pending = null;
  run.pack = null;
  run.screen = result === 'death' ? 'gameover' : 'victory';
}

// ================================================================ shop, forge & packs

const BASE_PRICES: Record<ShopItem['id'], number> = {
  dicePack: 35, reelPack: 30, relicPack: 75, ringPack: 60, upgradeDie: 45, removeSymbol: 35, heal: 25, newDie: 90,
  ringSlot: 80, pedestal1: 0, pedestal2: 0,
};

function makeShop(x: Ctx): ShopItem[] {
  const run = x.run;
  const m = (1 + 0.03 * Math.min(run.floor, 60)) * ascensionMods(run.ascension).priceMul * (1 + 0.15 * blightStacks(run, 'inflation'));
  const ids: ShopItem['id'][] = ['dicePack', 'reelPack', 'relicPack', 'ringPack', 'upgradeDie', 'removeSymbol', 'heal'];
  if (run.dice.length < 4) ids.push('newDie');
  if (run.ringSlots < MAX_RING_SLOTS) ids.push('ringSlot');
  const items: ShopItem[] = ids.map((id) => ({
    id, price: Math.round(BASE_PRICES[id] * m * (id === 'ringSlot' ? 1 + 0.6 * (run.ringSlots - 4) : 1)), sold: false,
  }));
  // ring pedestal: two rings for direct sale
  const owned = new Set(run.rings.map((r) => r.key));
  const picks: string[] = [];
  for (let i = 0; i < 2; i++) {
    const k = pickRing(x, [...owned, ...picks]);
    if (k) picks.push(k);
  }
  picks.forEach((k, i) => items.push({ id: i === 0 ? 'pedestal1' : 'pedestal2', ring: k, price: Math.round(RING_PRICE[RINGS[k].rarity] * m), sold: false }));
  return items;
}

function charge(x: Ctx, id: ShopItem['id']) {
  const run = x.run;
  const item = run.shop.find((i) => i.id === id);
  if (!item || item.sold || run.gold < item.price) invalid();
  run.gold -= item.price;
  item.sold = true;
}

function buy(x: Ctx, id: ShopItem['id']) {
  const run = x.run;
  if (run.screen !== 'shop' || run.pending) invalid();
  const item = run.shop.find((i) => i.id === id);
  if (!item || item.sold || run.gold < item.price) invalid();
  switch (id) {
    case 'dicePack':
    case 'reelPack':
    case 'relicPack':
    case 'ringPack':
      charge(x, id);
      openPack(x, id === 'dicePack' ? 'dice' : id === 'reelPack' ? 'reel' : id === 'ringPack' ? 'ring' : 'relic', 'shop');
      if (!run.pack || run.pack.options.length === 0) invalid();
      return;
    case 'ringSlot':
      if (run.ringSlots >= MAX_RING_SLOTS) invalid();
      charge(x, id);
      run.ringSlots++;
      x.emit({ kind: 'popup', text: `RINGPLÄTZE ${run.ringSlots}!`, tone: 'crit', target: 'center' });
      return;
    case 'pedestal1':
    case 'pedestal2':
      charge(x, id);
      acquireRing(x, item.ring!, false);
      return;
    case 'heal':
      if (run.hp >= run.maxHp) invalid();
      charge(x, id);
      heal(x, Math.ceil(run.maxHp * 0.3));
      return;
    case 'newDie':
      charge(x, id);
      run.dice.push({ id: x.nid('d'), faces: [fc('atk', 3), fc('blk', 3), fc('atk', 4), fc('blk', 4), fc('gold', 3), fc('nudge', 0)], level: 0 });
      return;
    case 'upgradeDie':
      run.pending = { kind: 'upgradeDie' };
      return;
    case 'removeSymbol':
      run.pending = { kind: 'removeSymbol' };
      return;
  }
}

const fc = (kind: Face['kind'], v: number): Face => ({ kind, v });

function pickRelic(x: Ctx, pool: string[], minRarity: number): string | null {
  const tier = x.s.meta.packTier;
  const weights = [55, 30, tier >= 1 || minRarity >= 2 ? 12 : 0, tier >= 2 || minRarity >= 2 ? 4 : 0];
  const avail = pool.filter((k) => RELICS[k].rarity >= minRarity && weights[RELICS[k].rarity] > 0);
  if (avail.length === 0) return pool.length ? x.pick(pool) : null;
  const total = avail.reduce((s, k) => s + weights[RELICS[k].rarity], 0);
  let r = x.rnd() * total;
  for (const k of avail) {
    r -= weights[RELICS[k].rarity];
    if (r <= 0) return k;
  }
  return avail[avail.length - 1];
}

function openPack(x: Ctx, kind: PackKind, ret: Run['screen']) {
  const run = x.run;
  const tier = x.s.meta.packTier;
  const options: PackOption[] = [];
  if (kind === 'dice') {
    const pool = FACE_POOL.slice(0, tier + 1).flat();
    const seen = new Set<string>();
    let guard = 0;
    while (options.length < 3 && guard++ < 60) {
      const face = x.pick(pool);
      const k = `${face.kind}${face.v}`;
      if (seen.has(k)) continue;
      seen.add(k);
      options.push({ kind: 'face', face: { ...face } });
    }
  } else if (kind === 'reel') {
    const pool = SYMBOL_POOL.slice(0, tier + 1).flat();
    for (let i = 0; i < 3; i++) {
      const sym = x.pick(pool);
      const count = tier >= 1 && x.rnd() < 0.35 * tier ? 2 : 1;
      options.push({ kind: 'symbol', sym, count });
    }
  } else if (kind === 'ring') {
    const picked: string[] = [];
    let guard = 0;
    while (picked.length < 3 && guard++ < 40) {
      const k = pickRing(x, [...run.rings.map((r) => r.key), ...picked]);
      if (k) picked.push(k);
    }
    for (const r of picked) options.push({ kind: 'ring', ring: r });
  } else {
    const owned = new Set(run.relics);
    let pool = Object.keys(RELICS).filter((k) => !owned.has(k));
    if (run.reels.length >= 5) pool = pool.filter((k) => k !== 'fifthReel');
    const picked: string[] = [];
    if (kind === 'mythic') {
      const mythics = pool.filter((k) => RELICS[k].rarity === 3);
      if (mythics.length) picked.push(x.pick(mythics));
    }
    let guard = 0;
    while (picked.length < Math.min(3, pool.length) && guard++ < 80) {
      const r = pickRelic(x, pool.filter((k) => !picked.includes(k)), kind === 'mythic' ? 2 : 0);
      if (r && !picked.includes(r)) picked.push(r);
    }
    for (const r of picked) options.push({ kind: 'relic', relic: r });
  }
  run.pack = { kind, options };
  run.packReturn = ret;
  run.stats.packsOpened++;
  growRings(x, 'collector', 0.15);
  run.pending = null;
  run.screen = 'pack';
}

function pickOption(x: Ctx, index: number) {
  const run = x.run;
  if (run.screen !== 'pack' || !run.pack || run.pending) invalid();
  const o = run.pack.options[index];
  if (!o) invalid();
  if (o.kind === 'face') {
    run.pending = { kind: 'faceTarget', face: o.face };
    return;
  }
  if (o.kind === 'symbol') {
    run.pending = { kind: 'symbolTarget', sym: o.sym, count: o.count };
    return;
  }
  if (o.kind === 'ring') {
    if (acquireRing(x, o.ring, true)) finishPack(x);
    return;
  }
  run.relics.push(o.relic);
  if (o.relic === 'fifthReel' && run.reels.length < 5) run.reels.push({ id: x.nid('r'), strip: [...run.reels[0].strip] });
  x.emit({ kind: 'popup', text: RELICS[o.relic].name.toUpperCase(), tone: 'crit', target: 'center', big: true });
  finishPack(x);
}

function finishPack(x: Ctx) {
  const run = x.run;
  run.pack = null;
  run.pending = null;
  goTo(x, run.packReturn);
}

export function fuseDiceFaces(a: Die, b: Die): Face[] {
  return a.faces.map((fa, i) => {
    const fb = b.faces[i] ?? fa;
    const best = faceScore(fb) > faceScore(fa) ? fb : fa;
    if (best.kind === 'blank') return { kind: 'atk', v: 4 };
    return best.v > 0 ? { ...best, v: best.kind === 'xmult' ? best.v + 10 : best.v + 1 } : { ...best };
  });
}

function chooseDie(x: Ctx, dieId: string) {
  const run = x.run;
  const p = run.pending;
  const die = run.dice.find((d) => d.id === dieId);
  if (!p || !die) invalid();
  if (p.kind === 'faceTarget') {
    p.dieId = dieId;
    return;
  }
  if (p.kind === 'upgradeDie') {
    charge(x, 'upgradeDie');
    die.level++;
    die.faces = die.faces.map((f0) =>
      f0.kind === 'blank' ? { kind: 'atk', v: 3 } : f0.v > 0 ? { ...f0, v: f0.kind === 'xmult' ? f0.v + 10 : f0.v + 1 } : f0,
    );
    run.pending = null;
    x.emit({ kind: 'popup', text: 'WÜRFEL VERBESSERT!', tone: 'crit', target: 'center' });
    return;
  }
  if (p.kind === 'fuseDice') {
    if (!p.first) {
      p.first = dieId;
      return;
    }
    if (p.first === dieId) invalid();
    const a = run.dice.find((d) => d.id === p.first)!;
    a.faces = fuseDiceFaces(a, die);
    a.level = Math.max(a.level, die.level) + 1;
    run.dice = run.dice.filter((d) => d.id !== dieId);
    run.pending = null;
    run.forgeUsed = true;
    x.emit({ kind: 'popup', text: 'WÜRFEL VERSCHMOLZEN!', tone: 'crit', target: 'center', big: true });
    return;
  }
  invalid();
}

export function fusableSymbols(run: Run): Sym[] {
  const counts = new Map<Sym, number>();
  for (const r of run.reels) for (const s of r.strip) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts.entries()].filter(([s, n]) => s !== 'blank' && n >= 2).map(([s]) => s);
}

function fuseSymbol(x: Ctx, sym: Sym) {
  const run = x.run;
  if (!run.pending || run.pending.kind !== 'fuseSymbol' || !fusableSymbols(run).includes(sym)) invalid();
  let removed = 0;
  // remove from the longest reels first so short reels keep their identity
  const order = [...run.reels].sort((a, b) => b.strip.length - a.strip.length);
  for (const r of order) {
    while (removed < 2 && r.strip.includes(sym) && r.strip.length > 3) {
      r.strip.splice(r.strip.indexOf(sym), 1);
      removed++;
    }
  }
  if (removed < 2) invalid();
  run.symLevels[sym] = (run.symLevels[sym] ?? 0) + 1;
  run.pending = null;
  run.forgeUsed = true;
  x.emit({ kind: 'popup', text: `${SYMBOLS[sym].name.toUpperCase()} ST ${run.symLevels[sym]}!`, tone: 'crit', target: 'center', big: true });
}

function chooseFace(x: Ctx, faceIndex: number) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'faceTarget' || !p.dieId) invalid();
  const die = run.dice.find((d) => d.id === p.dieId);
  if (!die || faceIndex < 0 || faceIndex >= die.faces.length) invalid();
  die.faces[faceIndex] = { ...p.face };
  finishPack(x);
}

function chooseReel(x: Ctx, reelId: string) {
  const run = x.run;
  const p = run.pending;
  const reel = run.reels.find((r) => r.id === reelId);
  if (!p || !reel) invalid();
  if (p.kind === 'symbolTarget') {
    for (let i = 0; i < p.count; i++) reel.strip.push(p.sym);
    finishPack(x);
    return;
  }
  if (p.kind === 'removeSymbol') {
    p.reelId = reelId;
    return;
  }
  invalid();
}

function chooseSymbol(x: Ctx, index: number) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'removeSymbol' || !p.reelId) invalid();
  const reel = run.reels.find((r) => r.id === p.reelId);
  if (!reel || reel.strip.length <= 3 || index < 0 || index >= reel.strip.length) invalid();
  charge(x, 'removeSymbol');
  reel.strip.splice(index, 1);
  run.pending = null;
}

// ================================================================ rings

function newRing(x: Ctx, key: string): RingInst {
  return { uid: x.nid('g'), key, grow: 0 };
}

/** Adds a ring; when the rail is full, asks which ring to replace. Returns true when equipped immediately. */
function acquireRing(x: Ctx, key: string, fromPack: boolean): boolean {
  const run = x.run;
  x.emit({ kind: 'popup', text: RINGS[key].name.toUpperCase(), tone: 'crit', target: 'center', big: true });
  if (run.rings.length < run.ringSlots) {
    run.rings.push(newRing(x, key));
    return true;
  }
  run.pending = { kind: 'ringReplace', ring: key, fromPack };
  return false;
}

function pickRing(x: Ctx, exclude: string[]): string | null {
  const tier = x.s.meta.packTier;
  const weights = [55, 30, tier >= 1 ? 12 : 4, tier >= 2 ? 4 : 1];
  const avail = Object.keys(RINGS).filter((k) => !exclude.includes(k));
  if (avail.length === 0) return null;
  const total = avail.reduce((n, k) => n + weights[RINGS[k].rarity], 0);
  let r = x.rnd() * total;
  for (const k of avail) {
    r -= weights[RINGS[k].rarity];
    if (r <= 0) return k;
  }
  return avail[avail.length - 1];
}

function growRings(x: Ctx, key: string, amount: number) {
  const run = x.run;
  run.rings.forEach((r, i) => {
    if (r.key !== key) return;
    r.grow = safe(r.grow + amount);
    x.emit({ kind: 'ring', ring: i, text: `+×${Math.round(amount * 100) / 100}` });
  });
}

function tryPhoenix(x: Ctx): boolean {
  const run = x.run;
  const i = run.rings.findIndex((r) => r.key === 'phoenix');
  if (i < 0) return false;
  run.rings.splice(i, 1);
  run.hp = Math.ceil(run.maxHp * 0.5);
  x.emit({ kind: 'popup', text: 'PHÖNIX-WIEDERGEBURT!', tone: 'heal', target: 'center', big: true });
  x.emit({ kind: 'shake', big: true });
  return true;
}

// ================================================================ meta

function buyMeta(x: Ctx, a: Extract<Action, { type: 'buyMeta' }>) {
  const m = x.s.meta;
  if (a.what === 'archetype') {
    const cost = ARCHETYPES[a.id].cost;
    if (m.unlockedArchetypes.includes(a.id) || m.shards < cost) invalid();
    m.shards -= cost;
    m.unlockedArchetypes.push(a.id);
    return;
  }
  if (a.what === 'tier') {
    const next = PACK_TIERS[m.packTier + 1];
    if (!next || m.shards < next.cost) invalid();
    m.shards -= next.cost;
    m.packTier++;
    return;
  }
  const cost = META_UPGRADES.vitalityCost(m.vitality);
  if (m.vitality >= META_UPGRADES.vitalityMax || m.shards < cost) invalid();
  m.shards -= cost;
  m.vitality++;
}

// ================================================================ persistence

export const SAVE_KEY = 'reelrogue.save.v1';

export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, events: [] });
}

export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (!s.meta || typeof s.version !== 'number') return null;
    s.meta = { ...defaultMeta(), ...s.meta };
    s.events = [];
    if (s.version !== SAVE_VERSION) {
      // older save: keep meta progression, drop the incompatible run
      s.run = null;
      s.version = SAVE_VERSION;
    }
    return s;
  } catch {
    return null;
  }
}
