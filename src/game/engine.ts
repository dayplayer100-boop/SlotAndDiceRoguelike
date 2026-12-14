import {
  ARCHETYPES, ENEMIES, FACE_INFO, FACE_POOL, FLOORS_PER_ACT, META_UPGRADES, PACK_TIERS, RELICS,
  SYMBOL_BASE, SYMBOL_POOL, TOTAL_FLOORS,
} from './data';
import type {
  ArchetypeId, Combat, Die, Enemy, Face, FxEvent, GameState, Meta, PackKind, PackOption, ReelState, Run,
  RunSummary, ShopItem, Sym,
} from './types';

export const SAVE_VERSION = 1;

// ---------------------------------------------------------------- formulas

/** Combo multiplier by chain length: 1→1, 2→1.25, 3→1.75, 4→2.25, 5→3. */
export function comboMult(n: number): number {
  return [0, 1, 1.25, 1.75, 2.25, 3][Math.min(Math.max(n, 0), 5)];
}

export interface Chain {
  sym: Sym; // 'mult' only for a chain made purely of multipliers (Jackpot)
  n: number;
  wilds: number;
  start: number;
}

/** Group the payline into chains. Multipliers are wild: they join the chain on their left, leading ones the chain on their right. */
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
  dmg: number;
  pierce: number; // fraction of the hit that ignores block
}

export interface PaylineResult {
  chains: Chain[];
  hits: Hit[];
  block: number;
  gold: number;
  poison: number;
  crits: number;
  maxChain: number;
  edge: number;
  edgeConsumed: number;
  popups: { text: string; tone: FxEvent['tone']; big: boolean }[];
}

export interface PaylineCtx {
  relics: string[];
  edge: number;
  weak: boolean;
}

/**
 * Resolve the combat slot payline.
 * - Non-dagger chain: amount = round(base × n × (comboMult(n) + wildBonus × wilds)).
 * - Single dagger: 1 hit of base, +1 Edge (kept).
 * - Dagger Barrage (n ≥ 2): Edge += daggers; hits = n + floor(Edge / 2);
 *   per hit = ceil(base × (1 + 0.25 × (n − 1) + wildBonus × wilds)); 50% pierces block (100% with Serrated Edge); Edge resets.
 * - n ≥ 3: Critical Burst → bonus spin.
 */
export function resolvePayline(syms: Sym[], ctx: PaylineCtx): PaylineResult {
  const has = (r: string) => ctx.relics.includes(r);
  const wildBonus = has('wildHeart') ? 1 : 0.5;
  const weakMul = ctx.weak ? 0.75 : 1;
  const chains = findChains(syms);
  const out: PaylineResult = {
    chains, hits: [], block: 0, gold: 0, poison: 0, crits: 0, maxChain: 0, edge: ctx.edge, edgeConsumed: 0, popups: [],
  };
  for (const c of chains) {
    out.maxChain = Math.max(out.maxChain, c.n);
    const cm = comboMult(c.n) + wildBonus * c.wilds;
    const label = c.n >= 3 ? `${c.n}× CHAIN!` : c.n === 2 ? '2× chain' : '';
    switch (c.sym) {
      case 'dagger': {
        const base = SYMBOL_BASE.dagger + (has('whetstone') ? 1 : 0);
        out.edge += c.n - c.wilds;
        if (c.n === 1) {
          out.hits.push({ dmg: Math.floor(base * weakMul), pierce: 0 });
        } else {
          const hits = c.n + Math.floor(out.edge / 2);
          const per = Math.floor(Math.ceil(base * (1 + 0.25 * (c.n - 1) + wildBonus * c.wilds)) * weakMul);
          const pierce = has('serrated') ? 1 : 0.5;
          for (let i = 0; i < hits; i++) out.hits.push({ dmg: per, pierce });
          out.edgeConsumed += out.edge;
          out.popups.push({ text: `DAGGER BARRAGE ${hits}×${per}`, tone: 'dmg', big: c.n >= 3 });
          out.edge = 0;
        }
        break;
      }
      case 'shield': {
        const base = SYMBOL_BASE.shield + (has('rivet') ? 1 : 0);
        const v = Math.round(base * c.n * cm);
        out.block += v;
        if (label) out.popups.push({ text: `${label} +${v} Block`, tone: 'block', big: c.n >= 3 });
        break;
      }
      case 'coin': {
        const v = Math.round(SYMBOL_BASE.coin * c.n * cm * (has('luckyCoin') ? 1.5 : 1));
        out.gold += v;
        if (label) out.popups.push({ text: `${label} +${v} Gold`, tone: 'gold', big: c.n >= 3 });
        break;
      }
      case 'poison': {
        const base = SYMBOL_BASE.poison + (has('gland') ? 1 : 0);
        const v = Math.round(base * c.n * cm);
        out.poison += v;
        if (label) out.popups.push({ text: `${label} +${v} Poison`, tone: 'poison', big: c.n >= 3 });
        break;
      }
      case 'mult': {
        const v = Math.round(3 * c.n * cm);
        out.gold += v;
        out.popups.push({ text: `WILD JACKPOT +${v} Gold`, tone: 'gold', big: c.n >= 3 });
        break;
      }
      default:
        break;
    }
    if (c.n >= 3) out.crits++;
  }
  if (out.crits > 0) out.popups.push({ text: 'CRITICAL BURST! Bonus spin', tone: 'crit', big: true });
  return out;
}

/** Apply a hit to a target with block. Returns HP damage dealt. */
export function applyHit(target: { hp: number; block: number }, dmg: number, pierce: number): number {
  const pierced = Math.floor(dmg * pierce);
  const rest = dmg - pierced;
  const absorbed = Math.min(target.block, rest);
  target.block -= absorbed;
  const dealt = rest - absorbed + pierced;
  target.hp -= dealt;
  return dealt;
}

export function ascensionMods(a: number) {
  return { hpMul: 1 + 0.12 * a, dmgAdd: Math.floor(a / 2), priceMul: a >= 3 ? 1.2 : 1, extraBlank: a >= 4 };
}

export function computeScore(run: Run): number {
  const s = run.stats;
  return run.floor * 10 + s.enemiesKilled * 4 + s.highestCombo * 6 + s.bossesKilled * 30 + Math.floor(s.goldEarned / 10);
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

// ---------------------------------------------------------------- state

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
  | { type: 'buy'; item: ShopItem['id'] }
  | { type: 'pickOption'; index: number }
  | { type: 'skipPack' }
  | { type: 'chooseDie'; dieId: string }
  | { type: 'chooseFace'; faceIndex: number }
  | { type: 'chooseReel'; reelId: string }
  | { type: 'chooseSymbol'; index: number }
  | { type: 'cancelPending' }
  | { type: 'leaveShop' }
  | { type: 'prestige' }
  | { type: 'continueRun' }
  | { type: 'toMenu' }
  | { type: 'buyMeta'; what: 'archetype'; id: ArchetypeId }
  | { type: 'buyMeta'; what: 'tier' | 'vitality' }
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
    if (this.s.events.length > 24) this.s.events.splice(0, this.s.events.length - 24);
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
      if (!s.run) invalid();
      return finishRun(x, 'death', 'Abandoned');
    case 'toMenu':
      s.run = null;
      return;
    case 'buyMeta':
      return buyMeta(x, a);
    default:
      break;
  }
  const run = x.run;
  switch (a.type) {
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
    case 'cancelPending':
      run.pending = null;
      return;
    case 'leaveShop':
      if (run.screen !== 'shop') invalid();
      run.pending = null;
      run.floor++;
      return startCombat(x);
    case 'prestige':
      if (run.screen !== 'bossCleared') invalid();
      return finishRun(x, 'prestige', null);
    case 'continueRun':
      if (run.screen !== 'bossCleared') invalid();
      return goTo(x, 'shop');
    default:
      return;
  }
}

function combat(x: Ctx): Combat {
  const c = x.run.combat;
  if (!c || x.run.screen !== 'combat') invalid();
  return c;
}

// ---------------------------------------------------------------- run lifecycle

function startRun(x: Ctx, id: ArchetypeId, ascension: number) {
  const s = x.s;
  if (!s.meta.unlockedArchetypes.includes(id) || ascension < 0 || ascension > s.meta.maxAscension) invalid();
  const def = ARCHETYPES[id];
  const hp = def.hp + s.meta.vitality * 5 - (ascension >= 5 ? 6 : 0);
  s.run = {
    archetype: id, ascension, floor: 1, hp, maxHp: hp, gold: def.gold,
    dice: [], reels: [], relics: [...def.relics], screen: 'combat', combat: null, shop: [], pack: null,
    packReturn: 'shop', pending: null, reward: null, idSeq: 0, summary: null,
    stats: { damageDealt: 0, highestCombo: 0, highestHit: 0, goldEarned: 0, enemiesKilled: 0, bossesKilled: 0, turns: 0, crits: 0 },
  };
  for (const faces of def.dice) s.run.dice.push({ id: x.nid('d'), faces: faces.map((f) => ({ ...f })), level: 0 });
  for (const strip of def.reels) s.run.reels.push({ id: x.nid('r'), strip: [...strip] });
  s.meta.runs++;
  startCombat(x);
}

function startCombat(x: Ctx) {
  const run = x.run;
  const act = Math.min(2, Math.floor((run.floor - 1) / FLOORS_PER_ACT));
  const pos = ((run.floor - 1) % FLOORS_PER_ACT) + 1;
  const kind: Enemy['kind'] = pos === FLOORS_PER_ACT ? 'boss' : pos === 4 ? 'elite' : 'normal';
  const def = x.pick(ENEMIES[act][kind]);
  const mods = ascensionMods(run.ascension);
  const hp = Math.round(def.hp * (kind === 'boss' ? 1 : 1 + 0.06 * (pos - 1)) * mods.hpMul);
  const enemy: Enemy = {
    key: def.name, name: def.name, emoji: def.emoji, hp, maxHp: hp, block: 0, poison: 0, charged: false,
    intents: def.intents.map((i) => ({ ...i })), intentIdx: 0, kind,
  };
  const strips = run.reels.map((r) => (mods.extraBlank ? [...r.strip, 'blank' as Sym] : [...r.strip]));
  run.combat = {
    enemy, turn: 0, dice: [], strips, reels: strips.map(() => ({ pos: 0, locked: false, forced: null })),
    locks: 0, nudges: 0, respins: 0, fired: false, bonusFires: 0, edge: x.has('sharpMind') ? 2 : 0,
    playerBlock: 0, playerPoison: 0, playerWeak: 0, rollKey: 0, spinKey: 0, log: [`${def.emoji} ${def.name} appears!`],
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

function rollDice(x: Ctx, c: Combat) {
  c.dice = x.run.dice.map((d: Die) => ({ dieId: d.id, face: { ...x.pick(d.faces) }, used: false }));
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
    x.emit({ kind: 'popup', text: `-${c.playerPoison} ☠`, tone: 'poison', target: 'player' });
    c.playerPoison--;
    if (run.hp <= 0) return finishRun(x, 'death', 'Poison');
  }
  c.locks = 1 + (x.has('clamp') ? 1 : 0);
  c.nudges = 1 + (x.has('gear') ? 1 : 0);
  c.respins = 1 + (x.has('secondWind') ? 1 : 0);
  c.fired = false;
  c.bonusFires = 0;
  rollDice(x, c);
  spinReels(x, c, true);
}

function heal(x: Ctx, v: number) {
  const run = x.run;
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + v);
  if (run.hp > before) x.emit({ kind: 'popup', text: `+${run.hp - before} ❤`, tone: 'heal', target: 'player' });
}

function gainGold(x: Ctx, v: number) {
  x.run.gold += v;
  x.run.stats.goldEarned += v;
}

function dealToEnemy(x: Ctx, dmg: number, pierce: number): number {
  const c = x.run.combat!;
  const dealt = applyHit(c.enemy, dmg, pierce);
  x.run.stats.damageDealt += dealt;
  x.run.stats.highestHit = Math.max(x.run.stats.highestHit, dealt);
  return dealt;
}

function useDie(x: Ctx, index: number) {
  const c = combat(x);
  const d = c.dice[index];
  if (!d || d.used) invalid();
  d.used = true;
  const v = d.face.v;
  const weak = c.playerWeak > 0 ? 0.75 : 1;
  switch (d.face.kind) {
    case 'atk': {
      const dealt = dealToEnemy(x, Math.floor((v + (x.has('loaded') ? 1 : 0)) * weak), 0);
      x.emit({ kind: 'popup', text: `-${dealt}`, tone: 'dmg', target: 'enemy' });
      break;
    }
    case 'blk':
      c.playerBlock += v;
      x.emit({ kind: 'popup', text: `+${v} 🛡`, tone: 'block', target: 'player' });
      break;
    case 'gold':
      gainGold(x, v);
      x.emit({ kind: 'popup', text: `+${v} 🪙`, tone: 'gold', target: 'player' });
      break;
    case 'poison':
      c.enemy.poison += v;
      x.emit({ kind: 'popup', text: `+${v} ☠`, tone: 'poison', target: 'enemy' });
      break;
    case 'heal':
      heal(x, v);
      break;
    case 'wild':
      c.respins++;
      x.emit({ kind: 'popup', text: '+1 Respin', tone: 'info', target: 'center' });
      break;
    case 'nudge':
      c.nudges++;
      x.emit({ kind: 'popup', text: '+1 Nudge', tone: 'info', target: 'center' });
      break;
    case 'lock':
      c.locks++;
      x.emit({ kind: 'popup', text: '+1 Lock', tone: 'info', target: 'center' });
      break;
    default:
      break;
  }
  checkEnemyDeath(x);
}

function slotDie(x: Ctx, index: number, reel: number) {
  const c = combat(x);
  const d = c.dice[index];
  const r = c.reels[reel];
  const sym = d ? FACE_INFO[d.face.kind].slot : null;
  if (!d || d.used || !r || !sym || c.fired) invalid();
  d.used = true;
  r.forced = sym;
  x.emit({ kind: 'popup', text: 'Forced!', tone: 'info', target: 'center' });
}

function fire(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (c.fired) invalid();
  const syms = c.reels.map((_, i) => visibleSym(c, i));
  const res = resolvePayline(syms, { relics: run.relics, edge: c.edge, weak: c.playerWeak > 0 });
  let total = 0;
  for (const h of res.hits) {
    total += dealToEnemy(x, h.dmg, h.pierce);
    if (h.pierce > 0 && x.has('venom')) c.enemy.poison += 1;
  }
  c.edge = res.edge;
  if (res.edgeConsumed > 0 && x.has('midas')) gainGold(x, res.edgeConsumed);
  c.playerBlock += res.block;
  if (res.gold) gainGold(x, res.gold);
  c.enemy.poison += res.poison;
  run.stats.highestCombo = Math.max(run.stats.highestCombo, res.maxChain);
  run.stats.crits += res.crits;
  for (const p of res.popups) x.emit({ kind: 'popup', text: p.text, tone: p.tone, target: 'center', big: p.big });
  if (total > 0) x.emit({ kind: 'popup', text: `-${total}`, tone: 'dmg', target: 'enemy', big: total >= 15 });
  if (res.block > 0) x.emit({ kind: 'popup', text: `+${res.block} 🛡`, tone: 'block', target: 'player' });
  if (res.gold > 0) x.emit({ kind: 'popup', text: `+${res.gold} 🪙`, tone: 'gold', target: 'player' });
  if (res.poison > 0) x.emit({ kind: 'popup', text: `+${res.poison} ☠`, tone: 'poison', target: 'enemy' });
  if (total >= 15 || res.crits > 0) x.emit({ kind: 'shake', big: total >= 30 });
  if (res.crits > 0 && x.has('bell')) heal(x, 4);
  c.log.unshift(`Reels: ${syms.join(' ')} → ${total} dmg${res.block ? `, ${res.block} block` : ''}`);
  c.log.length = Math.min(c.log.length, 6);
  c.reels.forEach((r) => (r.forced = null));
  if (checkEnemyDeath(x)) return;
  if (res.crits > 0 && c.bonusFires < 2) {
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
  x.emit({ kind: 'popup', text: `${c.enemy.name} defeated!`, tone: 'crit', target: 'center', big: true });
  const g = c.enemy.kind === 'boss' ? 60 : c.enemy.kind === 'elite' ? 30 + run.floor * 2 : 12 + run.floor * 2 + x.int(6);
  const freePack: PackKind | null = c.enemy.kind === 'normal' ? (x.rnd() < 0.5 ? 'dice' : 'reel') : 'relic';
  run.reward = { gold: g, freePack };
  run.screen = 'reward';
  return true;
}

function endTurn(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (!c.fired) {
    fire(x);
    if (run.screen !== 'combat') return;
    // A critical burst during an auto-fire grants a bonus spin; when ending the turn it is forfeited.
  }
  const e = c.enemy;
  const mods = ascensionMods(run.ascension);
  if (c.playerWeak > 0) c.playerWeak--;
  if (e.poison > 0) {
    const dealt = Math.min(e.hp, e.poison);
    e.hp -= e.poison;
    run.stats.damageDealt += dealt;
    x.emit({ kind: 'popup', text: `-${e.poison} ☠`, tone: 'poison', target: 'enemy' });
    e.poison--;
    if (checkEnemyDeath(x)) return;
  }
  e.block = 0;
  const intent = e.intents[e.intentIdx];
  const player = { hp: run.hp, block: c.playerBlock };
  const attack = (v: number, hits: number) => {
    const per = (v + mods.dmgAdd) * (e.charged ? 2 : 1);
    e.charged = false;
    let total = 0;
    for (let i = 0; i < hits; i++) total += applyHit(player, per, 0);
    x.emit({ kind: 'popup', text: total > 0 ? `-${total}` : 'Blocked!', tone: 'hurt', target: 'player', big: total >= 12 });
    if (total > 0) x.emit({ kind: 'flash' });
    if (total >= 12) x.emit({ kind: 'shake', big: total >= 20 });
  };
  switch (intent.type) {
    case 'attack':
      attack(intent.v, intent.hits);
      break;
    case 'block':
      e.block += intent.v + mods.dmgAdd;
      break;
    case 'attackBlock':
      attack(intent.v, 1);
      e.block += intent.b + mods.dmgAdd;
      break;
    case 'charge':
      e.charged = true;
      x.emit({ kind: 'popup', text: `${e.name} is charging!`, tone: 'crit', target: 'center' });
      break;
    case 'heal': {
      const v = Math.round(intent.v * mods.hpMul);
      e.hp = Math.min(e.maxHp, e.hp + v);
      x.emit({ kind: 'popup', text: `+${v}`, tone: 'heal', target: 'enemy' });
      break;
    }
    case 'debuff':
      if (intent.debuff === 'weak') c.playerWeak += intent.v;
      if (intent.debuff === 'poison') c.playerPoison += intent.v + Math.floor(mods.dmgAdd / 2);
      if (intent.debuff === 'jam') {
        for (let i = 0; i < intent.v; i++) {
          const ri = x.int(c.strips.length);
          c.strips[ri].push('blank');
        }
        x.emit({ kind: 'popup', text: `Reels jammed +${intent.v} ▫️`, tone: 'hurt', target: 'center' });
      }
      break;
  }
  run.hp = player.hp;
  c.playerBlock = player.block;
  e.intentIdx = (e.intentIdx + 1) % e.intents.length;
  if (run.hp <= 0) return finishRun(x, 'death', e.name);
  startPlayerTurn(x);
}

function goTo(x: Ctx, screen: Run['screen']) {
  const run = x.run;
  if (screen === 'shop') {
    run.shop = makeShop(x);
  }
  run.screen = screen;
}

function collectReward(x: Ctx) {
  const run = x.run;
  if (run.screen !== 'reward' || !run.reward) invalid();
  gainGold(x, run.reward.gold);
  const wasBoss = run.combat?.enemy.kind === 'boss';
  const pack = run.reward.freePack;
  run.reward = null;
  run.combat = null;
  if (wasBoss && run.floor >= TOTAL_FLOORS) return finishRun(x, 'victory', null);
  const next = wasBoss ? 'bossCleared' : 'shop';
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
    archetype: run.archetype, ascension: run.ascension, killedBy,
  };
  run.combat = null;
  run.pending = null;
  run.pack = null;
  run.screen = result === 'death' ? 'gameover' : 'victory';
}

// ---------------------------------------------------------------- shop & packs

const BASE_PRICES: Record<ShopItem['id'], number> = {
  dicePack: 35, reelPack: 30, relicPack: 75, upgradeDie: 45, removeSymbol: 35, heal: 25, newDie: 90,
};

function makeShop(x: Ctx): ShopItem[] {
  const run = x.run;
  const m = (1 + 0.03 * run.floor) * ascensionMods(run.ascension).priceMul;
  const ids: ShopItem['id'][] = ['dicePack', 'reelPack', 'relicPack', 'upgradeDie', 'removeSymbol', 'heal'];
  if (run.dice.length < 4) ids.push('newDie');
  return ids.map((id) => ({ id, price: Math.round(BASE_PRICES[id] * m), sold: false }));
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
    case 'relicPack': {
      charge(x, id);
      openPack(x, id === 'dicePack' ? 'dice' : id === 'reelPack' ? 'reel' : 'relic', 'shop');
      if (!run.pack || run.pack.options.length === 0) {
        run.gold += item.price;
        run.shop.find((i) => i.id === id)!.sold = false;
        run.pack = null;
        invalid();
      }
      return;
    }
    case 'heal':
      if (run.hp >= run.maxHp) invalid();
      charge(x, id);
      heal(x, Math.ceil(run.maxHp * 0.3));
      return;
    case 'newDie':
      charge(x, id);
      run.dice.push({ id: x.nid('d'), faces: [f2('atk', 3), f2('blk', 3), f2('atk', 4), f2('blk', 4), f2('gold', 3), f2('nudge', 0)], level: 0 });
      return;
    case 'upgradeDie':
      run.pending = { kind: 'upgradeDie' };
      return;
    case 'removeSymbol':
      run.pending = { kind: 'removeSymbol' };
      return;
  }
}

const f2 = (kind: Face['kind'], v: number): Face => ({ kind, v });

function openPack(x: Ctx, kind: PackKind, ret: Run['screen']) {
  const run = x.run;
  const tier = x.s.meta.packTier;
  const options: PackOption[] = [];
  if (kind === 'dice') {
    const pool = FACE_POOL.slice(0, tier + 1).flat();
    const seen = new Set<string>();
    let guard = 0;
    while (options.length < 3 && guard++ < 50) {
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
  } else {
    const owned = new Set(run.relics);
    let pool = Object.keys(RELICS).filter((k) => !owned.has(k) && RELICS[k].rarity <= tier);
    if (run.reels.length >= 5) pool = pool.filter((k) => k !== 'fifthReel');
    if (pool.length < 3) {
      pool = Object.keys(RELICS).filter((k) => !owned.has(k) && !(k === 'fifthReel' && run.reels.length >= 5));
    }
    const picked = new Set<string>();
    while (picked.size < Math.min(3, pool.length)) picked.add(x.pick(pool));
    for (const r of picked) options.push({ kind: 'relic', relic: r });
  }
  run.pack = { kind, options };
  run.packReturn = ret;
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
  run.relics.push(o.relic);
  if (o.relic === 'fifthReel' && run.reels.length < 5) {
    run.reels.push({ id: x.nid('r'), strip: [...run.reels[0].strip] });
  }
  x.emit({ kind: 'popup', text: `${RELICS[o.relic].icon} ${RELICS[o.relic].name}`, tone: 'crit', target: 'center', big: true });
  finishPack(x);
}

function finishPack(x: Ctx) {
  const run = x.run;
  run.pack = null;
  run.pending = null;
  goTo(x, run.packReturn);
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
    die.faces = die.faces.map((fc) =>
      fc.kind === 'blank' ? { kind: 'atk', v: 3 } : fc.v > 0 ? { ...fc, v: fc.v + 1 } : fc,
    );
    run.pending = null;
    x.emit({ kind: 'popup', text: 'Die upgraded!', tone: 'crit', target: 'center' });
    return;
  }
  invalid();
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

// ---------------------------------------------------------------- meta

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

// ---------------------------------------------------------------- persistence

export const SAVE_KEY = 'reelrogue.save.v1';

export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, events: [] });
}

export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (s.version !== SAVE_VERSION || !s.meta) return null;
    s.meta = { ...defaultMeta(), ...s.meta };
    s.events = [];
    return s;
  } catch {
    return null;
  }
}
