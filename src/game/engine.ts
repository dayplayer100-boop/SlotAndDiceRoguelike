import {
  ACTS_TO_WIN, BASE_PLAYS, BASE_REDRAWS, BOSS_RULES, COMBO_ORDER, HAND_SIZE, LEVELS_PER_ACT, MACHINES, MAX_HAND, MAX_PLAY,
  MAX_RING_SLOTS, RELICS, SYMBOL_POOL,
} from './data';
import { applyRings, RING_PRICE, RINGS } from './rings';
import { scoreHand } from './score';
import type {
  ComboId, FxEvent, GameState, MachineId, Meta, PackKind, PackOption, Play, PlayResult, Run, ShopItem, Sym, Tile,
} from './types';

export const SAVE_VERSION = 8;
export const SAVE_KEY = 'reelrogue.save.v1';

// ================================================================ Kurven

export const actOf = (level: number) => Math.ceil(level / LEVELS_PER_ACT);
export const posInAct = (level: number) => ((level - 1) % LEVELS_PER_ACT) + 1;
export const isBoss = (level: number) => posInAct(level) === LEVELS_PER_ACT;
export const LEVEL_NAMES = ['Kleine Ebene', 'Große Ebene', 'Boss-Ebene'];
export const FINAL_LEVEL = ACTS_TO_WIN * LEVELS_PER_ACT;
export const MIN_BAG = 10;

/** Glatt gerundete Zahl (2–3 signifikante Stellen). */
function nice(v: number) {
  if (!Number.isFinite(v)) return Number.MAX_VALUE;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
}

export function targetFor(level: number, ascension = 0) {
  const a = actOf(level);
  const grow = a <= ACTS_TO_WIN ? 2.3 ** (a - 1) : 2.3 ** (ACTS_TO_WIN - 1) * 3 ** (a - ACTS_TO_WIN);
  return nice(150 * grow * [1, 1.5, 2.1][posInAct(level) - 1] * (1 + 0.2 * ascension));
}

// ================================================================ Zustand

export function defaultMeta(): Meta {
  return { shards: 0, totalShards: 0, unlocked: ['classic'], maxAscension: 0, runs: 0, bestLevel: 0, bestSpin: 0, prestiges: 0 };
}

export function initialState(seed = Date.now()): GameState {
  return { version: SAVE_VERSION, rng: seed | 0, meta: defaultMeta(), run: null, events: [], eventSeq: 0 };
}

export type Action =
  | { type: 'startRun'; machine: MachineId; ascension: number }
  | { type: 'abandonRun' }
  | { type: 'toMenu' }
  | { type: 'playHand'; ids: string[] }
  | { type: 'redraw'; ids: string[] }
  | { type: 'collect' }
  | { type: 'buy'; id: string }
  | { type: 'reroll' }
  | { type: 'sellRing'; index: number }
  | { type: 'moveRing'; from: number; to: number }
  | { type: 'leaveShop' }
  | { type: 'pickOption'; index: number }
  | { type: 'skipPack' }
  | { type: 'chooseSymbol'; index: number }
  | { type: 'chooseSymType'; sym: Sym }
  | { type: 'chooseRingReplace'; index: number }
  | { type: 'cancelPending' }
  | { type: 'endless' }
  | { type: 'cashOut' }
  | { type: 'buyMachine'; id: MachineId }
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
  int(n: number) {
    return Math.floor(this.rnd() * n);
  }
  pick<T>(a: T[]): T {
    return a[this.int(a.length)];
  }
  shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  emit(e: Omit<FxEvent, 'id'>) {
    this.s.eventSeq++;
    this.s.events.push({ id: this.s.eventSeq, ...e });
    if (this.s.events.length > 30) this.s.events.splice(0, this.s.events.length - 30);
  }
  get run(): Run {
    if (!this.s.run) invalid();
    return this.s.run;
  }
  has(r: string) {
    return this.run.relics.includes(r);
  }
  nid(p: string) {
    this.run.idSeq++;
    return `${p}${this.run.idSeq}`;
  }
}

export function reduce(state: GameState, action: Action): GameState {
  if (action.type === 'clearEvents') return { ...state, events: state.events.filter((e) => e.id > action.upTo) };
  const s = structuredClone(state);
  try {
    handle(new Ctx(s), action);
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
      return startRun(x, a.machine, a.ascension);
    case 'abandonRun':
      if (!s.run || s.run.summary) invalid();
      return finishRun(x, 'abandoned');
    case 'toMenu':
      if (s.run && !s.run.summary) invalid();
      s.run = null;
      return;
    case 'playHand':
      return playHand(x, a.ids);
    case 'redraw':
      return redraw(x, a.ids);
    case 'collect':
      return collect(x);
    case 'buy':
      return buy(x, a.id);
    case 'reroll':
      return reroll(x);
    case 'sellRing': {
      const run = x.run;
      if (run.screen !== 'shop' || run.pending || !run.rings[a.index]) invalid();
      run.gold += sellValue(run.rings[a.index].key);
      run.rings.splice(a.index, 1);
      return;
    }
    case 'moveRing': {
      const run = x.run;
      const { from, to } = a;
      if (!run.rings[from] || to < 0 || to >= run.rings.length) invalid();
      const [r] = run.rings.splice(from, 1);
      run.rings.splice(to, 0, r);
      return;
    }
    case 'leaveShop':
      if (x.run.screen !== 'shop' || x.run.pending) invalid();
      x.run.level++;
      return startLevel(x);
    case 'pickOption':
      return pickOption(x, a.index);
    case 'skipPack':
      if (x.run.screen !== 'pack' || x.run.pending) invalid();
      return finishPack(x);
    case 'chooseSymbol':
      return chooseSymbol(x, a.index);
    case 'chooseSymType':
      return chooseSymType(x, a.sym);
    case 'chooseRingReplace': {
      const run = x.run;
      const p = run.pending;
      if (!p || p.kind !== 'ringReplace' || !run.rings[a.index]) invalid();
      if (p.itemId) charge(x, p.itemId);
      run.gold += sellValue(run.rings[a.index].key);
      run.rings[a.index] = { uid: x.nid('g'), key: p.ring, grow: 0 };
      run.pending = null;
      if (run.screen === 'pack') finishPack(x);
      return;
    }
    case 'cancelPending': {
      const run = x.run;
      if (!run.pending) invalid();
      const fromPack = run.screen === 'pack' && run.pending.kind === 'ringReplace';
      run.pending = null;
      if (fromPack) finishPack(x);
      return;
    }
    case 'endless': {
      const run = x.run;
      if (run.screen !== 'victory' || run.summary) invalid();
      run.endless = true;
      makeShop(x);
      run.screen = 'shop';
      return;
    }
    case 'cashOut':
      if (x.run.screen !== 'victory' || x.run.summary) invalid();
      return finishRun(x, x.run.endless ? 'cashout' : 'victory');
    case 'buyMachine': {
      const m = s.meta;
      const cost = MACHINES[a.id].cost;
      if (m.unlocked.includes(a.id) || m.shards < cost) invalid();
      m.shards -= cost;
      m.unlocked.push(a.id);
      return;
    }
  }
}

// ================================================================ Lauf

function startRun(x: Ctx, id: MachineId, ascension: number) {
  const s = x.s;
  if (s.run && !s.run.summary) invalid();
  if (!s.meta.unlocked.includes(id) || ascension < 0 || ascension > s.meta.maxAscension) invalid();
  const def = MACHINES[id];
  s.run = {
    machine: id, ascension, level: 1, gold: 4, bag: [...def.bag], handSize: HAND_SIZE, comboLv: {}, rings: [], ringSlots: 5,
    relics: [...def.relics], symLevels: {}, permMult: 1, endless: false, screen: 'play', play: null, payout: null, shop: [], rerolls: 0,
    pack: null, pending: null, stats: { bestSpin: 0, bestMult: 0, spins: 0, jackpots: 0, goldEarned: 0, packsOpened: 0 }, summary: null, idSeq: 0,
  };
  const run = s.run;
  if (def.ring) run.rings.push({ uid: x.nid('g'), key: def.ring, grow: 0 });
  s.meta.runs++;
  startLevel(x);
}

export function playsFor(run: Run, short: boolean) {
  return BASE_PLAYS + (run.relics.includes('spare') ? 1 : 0) + (run.rings.some((r) => r.key === 'heartbeat') ? 1 : 0) - (short ? 1 : 0)
    - (run.ascension >= 6 && isBoss(run.level) ? 1 : 0);
}

function startLevel(x: Ctx) {
  const run = x.run;
  const rule = isBoss(run.level) ? { ...x.pick(BOSS_RULES) } : null;
  const syms = [...run.bag];
  if (rule?.id === 'blanks') syms.push(...Array<Sym>(5).fill('blank'));
  if (rule?.id === 'ban') rule.sym = x.pick([...new Set(run.bag)].filter((y) => y !== 'blank' && y !== 'wild'));
  const play: Play = {
    target: targetFor(run.level, run.ascension),
    score: 0,
    plays: playsFor(run, rule?.id === 'short'),
    playsUsed: 0,
    redraws: rule?.id === 'noRedraw' ? 0 : BASE_REDRAWS + (x.has('hourglass') ? 1 : 0),
    handSize: Math.max(5, Math.min(MAX_HAND + 1, run.handSize + (x.has('wide') ? 1 : 0) - (rule?.id === 'small' ? 2 : 0))),
    deck: x.shuffle(syms.map((sym) => ({ id: x.nid('t'), sym }))),
    discard: [],
    hand: [],
    dealKey: 0,
    rule,
    last: null,
    jackpots: 0,
  };
  run.play = play;
  run.payout = null;
  run.screen = 'play';
  draw(x, false);
}

/** Hand bis zur Handgröße auffüllen; leerer Stapel → Ablage wird neu gemischt. */
function draw(x: Ctx, magnet: boolean) {
  const p = x.run.play!;
  while (p.hand.length < p.handSize) {
    if (p.deck.length === 0) {
      if (p.discard.length === 0) break;
      p.deck = x.shuffle(p.discard);
      p.discard = [];
    }
    let k = p.deck.length - 1;
    if (magnet) {
      const want = new Set<Sym>(p.hand.map((t) => t.sym).filter((y) => y !== 'blank'));
      for (let j = p.deck.length - 1; j >= Math.max(0, p.deck.length - 3); j--) {
        if (want.has(p.deck[j].sym)) {
          k = j;
          break;
        }
      }
    }
    p.hand.push(p.deck.splice(k, 1)[0]);
  }
  p.dealKey++;
}

function takeFromHand(p: Play, ids: string[]) {
  if (ids.length < 1 || ids.length > MAX_PLAY || new Set(ids).size !== ids.length) invalid();
  const tiles = ids.map((id) => p.hand.find((t) => t.id === id) ?? invalid());
  p.hand = p.hand.filter((t) => !ids.includes(t.id));
  return tiles;
}

function redraw(x: Ctx, ids: string[]) {
  const run = x.run;
  const p = run.play;
  if (run.screen !== 'play' || !p || p.redraws <= 0 || p.plays <= 0) invalid();
  const tiles = takeFromHand(p, ids);
  p.discard.push(...tiles);
  p.redraws--;
  p.last = null;
  draw(x, x.has('magnet'));
}

function safeRound(v: number) {
  return Number.isFinite(v) ? Math.round(v) : Number.MAX_VALUE;
}

function playHand(x: Ctx, ids: string[]) {
  const run = x.run;
  const p = run.play;
  if (run.screen !== 'play' || !p || p.plays <= 0) invalid();
  const tiles = takeFromHand(p, ids);
  const hs = scoreHand(tiles.map((t) => t.sym), {
    relics: run.relics, symLevels: run.symLevels, comboLv: run.comboLv, ban: p.rule?.id === 'ban' ? p.rule.sym : undefined,
    halfMult: p.rule?.id === 'halfMult', permMult: run.permMult,
  });
  p.plays--;
  p.playsUsed++;
  const rr = applyRings(run.rings, {
    line: hs.line, played: hs.played, combo: hs.combo, chains: hs.groups, firstSpin: p.playsUsed === 1,
    lastSpin: p.plays === 0 && hs.extraPlays === 0, gold: run.gold, ringSlots: run.ringSlots, rand: x.rnd(),
    mythics: run.rings.filter((r) => RINGS[r.key]?.rarity === 3).length,
  }, hs.points, hs.mult, p.rule?.id === 'ringLock' ? 0 : -1);
  const total = safeRound(rr.points * rr.mult);
  const res: PlayResult = {
    played: tiles, scoring: hs.scoring, combo: hs.combo, points: Math.round(rr.points), mult: Math.round(rr.mult * 100) / 100, total,
    steps: [...hs.steps, ...rr.triggers.map((t) => ({ kind: 'ring' as const, index: t.index, text: t.text, p: t.p, m: t.m }))],
    gold: hs.gold + rr.gold, extraPlays: hs.extraPlays, jackpot: hs.jackpot,
  };
  p.last = res;
  p.score = safeRound(p.score + total);
  p.plays += hs.extraPlays;
  // gespielte Symbole → Ablage; Bomben explodieren und verlassen den Automaten
  tiles.forEach((t, i) => {
    if (hs.bombs.includes(i)) {
      const k = run.bag.indexOf('bomb');
      if (k >= 0 && run.bag.length > MIN_BAG) run.bag.splice(k, 1);
      else p.discard.push(t);
    } else p.discard.push(t);
  });
  if (res.gold > 0) {
    run.gold += res.gold;
    run.stats.goldEarned += res.gold;
  }
  if (hs.jackpot) {
    p.jackpots++;
    run.stats.jackpots++;
    if (x.has('ascendant')) run.permMult = Math.round(run.permMult * 1.1 * 1000) / 1000;
    x.emit({ kind: 'sound', sound: 'jackpot' });
  }
  run.stats.spins++;
  run.stats.bestSpin = Math.max(run.stats.bestSpin, total);
  run.stats.bestMult = Math.max(run.stats.bestMult, res.mult);
  x.s.meta.bestSpin = Math.max(x.s.meta.bestSpin, total);
  if (total >= p.target * 0.4) x.emit({ kind: 'shake', big: total >= p.target });
  if (p.score >= p.target) return levelCleared(x);
  if (p.plays <= 0) {
    const ph = run.rings.findIndex((r) => r.key === 'phoenix');
    if (ph >= 0) {
      run.rings.splice(ph, 1);
      x.emit({ kind: 'popup', text: 'PHÖNIX RETTET DICH!', big: true });
      return levelCleared(x);
    }
    x.emit({ kind: 'sound', sound: 'fail' });
    run.screen = 'gameover';
    finishRun(x, 'gameover');
    return;
  }
  draw(x, false);
}

function levelCleared(x: Ctx) {
  const run = x.run;
  const p = run.play!;
  const cap = x.has('piggy') ? 10 : 5;
  const base = [3, 4, 5][posInAct(run.level) - 1] - (run.ascension >= 2 ? 1 : 0);
  const interest = Math.min(cap, Math.floor(run.gold / 5));
  run.payout = { base, spins: p.plays, interest, total: base + p.plays + interest };
  for (const r of run.rings) {
    if (r.key === 'growing') r.grow += 1;
    if (r.key === 'eternity' && isBoss(run.level)) r.grow += 0.5;
  }
  const glass = run.rings.findIndex((r) => r.key === 'glass');
  if (glass >= 0 && x.rnd() < 1 / 6) {
    run.rings.splice(glass, 1);
    x.emit({ kind: 'popup', text: 'GLASKANONE ZERBROCHEN!', big: true });
  }
  x.s.meta.bestLevel = Math.max(x.s.meta.bestLevel, run.level);
  x.emit({ kind: 'sound', sound: 'clear' });
  run.screen = 'cleared';
}

function collect(x: Ctx) {
  const run = x.run;
  if (run.screen !== 'cleared' || !run.payout) invalid();
  run.gold += run.payout.total;
  run.stats.goldEarned += run.payout.total;
  run.payout = null;
  if (run.level === FINAL_LEVEL && !run.endless) {
    run.screen = 'victory';
    return;
  }
  run.rerolls = 0;
  makeShop(x);
  run.screen = 'shop';
}

export function shardsFor(run: Run, result: string) {
  return Math.floor(run.level * 1.5) + (result === 'victory' || result === 'cashout' ? 15 : 0) + (run.endless ? run.level - FINAL_LEVEL : 0) + run.ascension * 2;
}

function finishRun(x: Ctx, result: 'gameover' | 'victory' | 'abandoned' | 'cashout') {
  const run = x.run;
  const m = x.s.meta;
  const shards = shardsFor(run, result);
  m.shards += shards;
  m.totalShards += shards;
  if ((result === 'victory' || result === 'cashout') && run.ascension === m.maxAscension && m.maxAscension < 8) m.maxAscension++;
  if (result === 'cashout') m.prestiges++;
  run.summary = { result, level: run.level, shards };
  run.pending = null;
  run.pack = null;
  if (result !== 'gameover') run.screen = result === 'abandoned' ? 'gameover' : 'victory';
}

// ================================================================ Laden & Packs

const PACK_PRICE: Record<PackKind, number> = { symbol: 4, ring: 6, relic: 8, plan: 5 };

function priceMul(x: Ctx) {
  return x.has('coupon') ? 0.75 : 1;
}

export function sellValue(key: string) {
  return Math.max(1, Math.floor(RING_PRICE[RINGS[key].rarity] / 2));
}

function rarityPick(x: Ctx, keys: string[], rarity: (k: string) => number): string | null {
  if (keys.length === 0) return null;
  const w = [60, 28, 10, 3];
  const total = keys.reduce((n, k) => n + w[rarity(k)], 0);
  let r = x.rnd() * total;
  for (const k of keys) {
    r -= w[rarity(k)];
    if (r <= 0) return k;
  }
  return keys[keys.length - 1];
}

function pickRing(x: Ctx, exclude: string[]) {
  return rarityPick(x, Object.keys(RINGS).filter((k) => !exclude.includes(k)), (k) => RINGS[k].rarity);
}

function pickRelic(x: Ctx, exclude: string[]) {
  const run = x.run;
  return rarityPick(x, Object.keys(RELICS).filter((k) => !run.relics.includes(k) && !exclude.includes(k)), (k) => RELICS[k].rarity);
}

function makeShop(x: Ctx) {
  const run = x.run;
  const pm = priceMul(x);
  const items: ShopItem[] = [];
  const owned = run.rings.map((r) => r.key);
  for (let i = 0; i < 2; i++) {
    const k = pickRing(x, [...owned, ...items.map((it) => (it.kind === 'ring' ? it.ring : ''))]);
    if (k) items.push({ id: x.nid('s'), kind: 'ring', ring: k, price: Math.round(RING_PRICE[RINGS[k].rarity] * pm), sold: false });
  }
  const rel = pickRelic(x, []);
  if (rel) items.push({ id: x.nid('s'), kind: 'relic', relic: rel, price: Math.round([6, 8, 10, 14][RELICS[rel].rarity] * pm), sold: false });
  items.push({ id: x.nid('s'), kind: 'plan', combo: x.pick(COMBO_ORDER.slice(1)), price: Math.round(4 * pm), sold: false });
  const kinds: PackKind[] = ['symbol', 'ring', 'relic', 'plan'];
  items.push({ id: x.nid('s'), kind: 'pack', pack: x.pick(kinds), price: 0, sold: false });
  items.forEach((it) => it.kind === 'pack' && (it.price = Math.round(PACK_PRICE[it.pack] * pm)));
  items.push({ id: x.nid('s'), kind: 'service', service: 'remove', price: Math.round(3 * pm), sold: false });
  items.push({ id: x.nid('s'), kind: 'service', service: 'upgrade', price: Math.round(5 * pm), sold: false });
  if (run.handSize < MAX_HAND) items.push({ id: x.nid('s'), kind: 'service', service: 'hand', price: Math.round((10 + 6 * (run.handSize - HAND_SIZE)) * pm), sold: false });
  if (run.ringSlots < MAX_RING_SLOTS) items.push({ id: x.nid('s'), kind: 'service', service: 'slot', price: Math.round((10 + 5 * (run.ringSlots - 5)) * pm), sold: false });
  run.shop = items;
}

export function rerollPrice(run: Run) {
  return 3 + run.rerolls;
}

function reroll(x: Ctx) {
  const run = x.run;
  if (run.screen !== 'shop' || run.pending || run.gold < rerollPrice(run)) invalid();
  run.gold -= rerollPrice(run);
  run.rerolls++;
  const services = run.shop.filter((i) => i.kind === 'service');
  makeShop(x);
  run.shop = [...run.shop.filter((i) => i.kind !== 'service'), ...services];
}

function item(x: Ctx, id: string) {
  const it = x.run.shop.find((i) => i.id === id);
  if (!it || it.sold || x.run.gold < it.price) invalid();
  return it;
}

function charge(x: Ctx, id: string) {
  const it = item(x, id);
  x.run.gold -= it.price;
  it.sold = true;
}

function levelUp(x: Ctx, c: ComboId) {
  x.run.comboLv[c] = (x.run.comboLv[c] ?? 0) + 1;
}

function buy(x: Ctx, id: string) {
  const run = x.run;
  if (run.screen !== 'shop' || run.pending) invalid();
  const it = item(x, id);
  switch (it.kind) {
    case 'ring':
      if (run.rings.length >= run.ringSlots) {
        run.pending = { kind: 'ringReplace', ring: it.ring, itemId: it.id };
        return;
      }
      charge(x, id);
      run.rings.push({ uid: x.nid('g'), key: it.ring, grow: 0 });
      break;
    case 'relic':
      charge(x, id);
      addRelic(x, it.relic);
      break;
    case 'plan':
      charge(x, id);
      levelUp(x, it.combo);
      break;
    case 'pack':
      charge(x, id);
      openPack(x, it.pack);
      break;
    case 'service':
      if (it.service === 'slot') {
        charge(x, id);
        run.ringSlots++;
      } else if (it.service === 'hand') {
        if (run.handSize >= MAX_HAND) invalid();
        charge(x, id);
        run.handSize++;
      } else if (it.service === 'remove') {
        if (run.bag.length <= MIN_BAG) invalid();
        run.pending = { kind: 'removeSymbol', itemId: id };
      } else run.pending = { kind: 'upgradeSymbol', itemId: id };
      return;
  }
  x.emit({ kind: 'sound', sound: 'buy' });
}

function addRelic(x: Ctx, k: string) {
  const run = x.run;
  run.relics.push(k);
  if (k === 'ringBox') run.ringSlots++;
}

function openPack(x: Ctx, kind: PackKind) {
  const run = x.run;
  const options: PackOption[] = [];
  if (kind === 'symbol') {
    const pool = SYMBOL_POOL.flat();
    const weights = SYMBOL_POOL.flatMap((tier, t) => tier.map(() => [6, 3, 1][t]));
    for (let i = 0; i < 3; i++) {
      let r = x.rnd() * weights.reduce((a, b) => a + b, 0);
      let k = 0;
      while ((r -= weights[k]) > 0) k++;
      options.push({ kind: 'symbol', sym: pool[k], count: x.rnd() < 0.4 ? 3 : 2 });
    }
  } else if (kind === 'plan') {
    const pool = x.shuffle(COMBO_ORDER.slice(1));
    pool.slice(0, 3).forEach((combo) => options.push({ kind: 'plan', combo }));
  } else if (kind === 'ring') {
    const picked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const k = pickRing(x, [...run.rings.map((r) => r.key), ...picked]);
      if (k) picked.push(k);
    }
    picked.forEach((ring) => options.push({ kind: 'ring', ring }));
  } else {
    const picked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const k = pickRelic(x, picked);
      if (k) picked.push(k);
    }
    picked.forEach((relic) => options.push({ kind: 'relic', relic }));
  }
  run.pack = { kind, options };
  run.stats.packsOpened++;
  for (const r of run.rings) if (r.key === 'collector') r.grow++;
  run.screen = 'pack';
}

function pickOption(x: Ctx, index: number) {
  const run = x.run;
  if (run.screen !== 'pack' || !run.pack || run.pending) invalid();
  const o = run.pack.options[index];
  if (!o) invalid();
  if (o.kind === 'symbol') for (let i = 0; i < o.count; i++) run.bag.push(o.sym);
  else if (o.kind === 'plan') levelUp(x, o.combo);
  else if (o.kind === 'ring') {
    if (run.rings.length >= run.ringSlots) {
      run.pending = { kind: 'ringReplace', ring: o.ring };
      return;
    }
    run.rings.push({ uid: x.nid('g'), key: o.ring, grow: 0 });
  } else addRelic(x, o.relic);
  finishPack(x);
}

function finishPack(x: Ctx) {
  const run = x.run;
  run.pack = null;
  run.pending = null;
  run.screen = 'shop';
}

function chooseSymbol(x: Ctx, index: number) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'removeSymbol' || run.bag.length <= MIN_BAG || !run.bag[index]) invalid();
  charge(x, p.itemId);
  run.bag.splice(index, 1);
  run.pending = null;
}

function chooseSymType(x: Ctx, sym: Sym) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'upgradeSymbol' || sym === 'blank' || sym === 'wild' || !run.bag.includes(sym)) invalid();
  charge(x, p.itemId);
  run.symLevels[sym] = (run.symLevels[sym] ?? 0) + 1;
  run.pending = null;
}

/** Zählt die Symbole im Automaten. */
export function bagCounts(bag: Sym[]) {
  const m = new Map<Sym, number>();
  for (const y of bag) m.set(y, (m.get(y) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export type { Tile };

// ================================================================ Speichern

export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, events: [] });
}

export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (!s.meta || typeof s.version !== 'number') return null;
    if (s.version !== SAVE_VERSION) {
      // ältere Spielprinzipien: Splitter-Stand und Freischaltungen mitnehmen, Lauf neu
      const old = s.meta as Partial<Meta>;
      return {
        ...initialState(s.rng),
        meta: {
          ...defaultMeta(), shards: old.shards ?? 0, totalShards: old.totalShards ?? 0, runs: old.runs ?? 0, prestiges: old.prestiges ?? 0,
          unlocked: Array.isArray(old.unlocked) && old.unlocked.every((m) => m in MACHINES) ? old.unlocked : ['classic'],
          maxAscension: old.maxAscension ?? 0, bestLevel: 0, bestSpin: 0,
        },
      };
    }
    s.meta = { ...defaultMeta(), ...s.meta };
    s.events = [];
    return s;
  } catch {
    return null;
  }
}
