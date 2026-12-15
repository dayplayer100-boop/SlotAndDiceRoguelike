import { ACTS_TO_WIN, BASE_SPINS, BOSS_RULES, LEVELS_PER_ACT, LINE_ORDER, LINES, MACHINES, MAX_REELS, MAX_RING_SLOTS, RELICS, SYMBOL_POOL } from './data';
import { applyRings, RING_PRICE, RINGS } from './rings';
import { scoreLine } from './score';
import type {
  FxEvent, GameState, LineResult, MachineId, Meta, PackKind, PackOption, Play, Run, ScoreStep, ShopItem, SpinResult, Sym,
} from './types';

export const SAVE_VERSION = 7;
export const SAVE_KEY = 'reelrogue.save.v1';

// ================================================================ Kurven

export const actOf = (level: number) => Math.ceil(level / LEVELS_PER_ACT);
export const posInAct = (level: number) => ((level - 1) % LEVELS_PER_ACT) + 1;
export const isBoss = (level: number) => posInAct(level) === LEVELS_PER_ACT;
export const LEVEL_NAMES = ['Kleine Ebene', 'Große Ebene', 'Boss-Ebene'];
export const FINAL_LEVEL = ACTS_TO_WIN * LEVELS_PER_ACT;

/** Glatt gerundete Zahl (2–3 signifikante Stellen). */
function nice(v: number) {
  if (!Number.isFinite(v)) return Number.MAX_VALUE;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
}

export function targetFor(level: number, ascension = 0) {
  const a = actOf(level);
  const grow = a <= ACTS_TO_WIN ? 2.15 ** (a - 1) : 2.15 ** (ACTS_TO_WIN - 1) * 3 ** (a - ACTS_TO_WIN);
  return nice(60 * grow * [1, 1.5, 2.2][posInAct(level) - 1] * (1 + 0.2 * ascension));
}

/** Felder pro Sekunde, mit denen die Walzen laufen. */
export function speedFor(level: number, relics: string[], fast: boolean) {
  return Math.round((2 + 0.18 * Math.min(actOf(level) - 1, 12)) * (relics.includes('slowmo') ? 0.75 : 1) * (fast ? 2 : 1) * 100) / 100;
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
  | { type: 'spin' }
  | { type: 'stopReel'; reel: number; pos: number }
  | { type: 'collect' }
  | { type: 'buy'; id: string }
  | { type: 'reroll' }
  | { type: 'sellRing'; index: number }
  | { type: 'moveRing'; from: number; to: number }
  | { type: 'leaveShop' }
  | { type: 'pickOption'; index: number }
  | { type: 'skipPack' }
  | { type: 'chooseReel'; reelId: string }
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
  ring(k: string) {
    return this.run.rings.some((r) => r.key === k);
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
    case 'spin':
      return spin(x);
    case 'stopReel':
      return stopReel(x, a.reel, a.pos);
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
      if (!run.rings[from] || to < 0 || to >= run.rings.length || run.play?.spinning) invalid();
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
    case 'chooseReel':
      return chooseReel(x, a.reelId);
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
      const fromPack = run.screen === 'pack' && run.pending.kind !== 'removeSymbol' && run.pending.kind !== 'upgradeSymbol';
      run.pending = null;
      if (fromPack) finishPack(x);
      return;
    }
    case 'endless': {
      const run = x.run;
      if (run.screen !== 'victory') invalid();
      run.endless = true;
      makeShop(x);
      run.screen = 'shop';
      return;
    }
    case 'cashOut':
      if (x.run.screen !== 'victory') invalid();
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
    machine: id, ascension, level: 1, gold: 4, reels: [], rings: [], ringSlots: 5, lines: ['mid'], relics: [...def.relics], symLevels: {}, permMult: 1,
    endless: false, screen: 'play', play: null, payout: null, shop: [], rerolls: 0, pack: null, pending: null,
    stats: { bestSpin: 0, bestMult: 0, spins: 0, jackpots: 0, goldEarned: 0, packsOpened: 0 }, summary: null, idSeq: 0,
  };
  const run = s.run;
  for (const strip of def.reels) run.reels.push({ id: x.nid('r'), strip: [...strip] });
  if (def.ring) run.rings.push({ uid: x.nid('g'), key: def.ring, grow: 0 });
  s.meta.runs++;
  startLevel(x);
}

export function spinsFor(run: Run, short: boolean) {
  return BASE_SPINS + (run.relics.includes('spare') ? 1 : 0) + (run.rings.some((r) => r.key === 'heartbeat') ? 1 : 0) - (short ? 1 : 0)
    - (run.ascension >= 6 && isBoss(run.level) ? 1 : 0);
}

function startLevel(x: Ctx) {
  const run = x.run;
  const rule = isBoss(run.level) ? { ...x.pick(BOSS_RULES) } : null;
  const strips = run.reels.map((r) => [...r.strip]);
  if (rule?.id === 'blanks') for (const st of strips) st.push('blank', 'blank');
  if (rule?.id === 'ban') {
    const syms = [...new Set(run.reels.flatMap((r) => r.strip))].filter((y) => y !== 'blank' && y !== 'wild');
    rule.sym = x.pick(syms);
  }
  const play: Play = {
    target: targetFor(run.level, run.ascension),
    score: 0,
    spinsLeft: spinsFor(run, rule?.id === 'short'),
    spinsUsed: 0,
    strips,
    stops: strips.map((st) => x.int(st.length)),
    spinning: false,
    spinKey: 0,
    speed: speedFor(run.level, run.relics, rule?.id === 'fast'),
    rule,
    last: null,
    jackpots: 0,
    boom: [],
  };
  run.play = play;
  run.payout = null;
  run.screen = 'play';
}

function spin(x: Ctx) {
  const run = x.run;
  const p = run.play;
  if (run.screen !== 'play' || !p || p.spinning || p.spinsLeft <= 0) invalid();
  // explodierte Bomben verschwinden erst jetzt, damit die Wertung sie noch zeigt
  for (const [i, k] of [...(p.boom ?? [])].sort((a, b) => b[1] - a[1])) {
    const st = p.strips[i];
    if (st && st[k] === 'bomb' && st.length > 3) st.splice(k, 1);
  }
  p.boom = [];
  p.spinning = true;
  p.stops = p.strips.map(() => null);
  p.spinKey++;
  p.spinsLeft--;
  p.spinsUsed++;
  p.last = null;
}

function stopReel(x: Ctx, reel: number, pos: number) {
  const run = x.run;
  const p = run.play;
  if (run.screen !== 'play' || !p || !p.spinning || p.stops[reel] !== null || p.stops[reel] === undefined) invalid();
  const st = p.strips[reel];
  if (!Number.isInteger(pos)) invalid();
  let at = ((pos % st.length) + st.length) % st.length;
  // Magnet: rastet auf das Symbol der linken Nachbarin ein, wenn es direkt daneben liegt
  const left = reel > 0 ? p.stops[reel - 1] : null;
  if (x.has('magnet') && left !== null && left !== undefined) {
    const want = p.strips[reel - 1][left];
    if (want !== 'blank' && st[at] !== want) {
      if (st[(at + 1) % st.length] === want) at = (at + 1) % st.length;
      else if (st[(at - 1 + st.length) % st.length] === want) at = (at - 1 + st.length) % st.length;
    }
  }
  p.stops[reel] = at;
  if (p.stops.every((v) => v !== null)) resolveSpin(x);
}

const wrap = (a: number, n: number) => ((a % n) + n) % n;

/** Symbol in Reihe r (0 oben, 1 Mitte, 2 unten) einer gestoppten Walze. */
export function cellIndex(strip: Sym[], stop: number, row: number) {
  return wrap(stop + 1 - row, strip.length);
}

function resolveSpin(x: Ctx) {
  const run = x.run;
  const p = run.play!;
  p.spinning = false;
  const n = p.strips.length;
  const rand = x.rnd();
  const mythics = run.rings.filter((r) => RINGS[r.key]?.rarity === 3).length;
  const lines: LineResult[] = [];
  const steps: ScoreStep[] = [];
  let total = 0;
  let gold = 0;
  let hearts = 0;
  let jackpot = false;
  const boom = new Map<string, [number, number]>();
  for (const id of run.lines) {
    const rows = LINES[id].rows(n);
    const raw = rows.map((r, i) => p.strips[i][cellIndex(p.strips[i], p.stops[i]!, r)]);
    const ls = scoreLine(raw, { relics: run.relics, symLevels: run.symLevels, ban: p.rule?.id === 'ban' ? p.rule.sym : undefined, halfChain: p.rule?.id === 'halfChain', permMult: run.permMult });
    const rr = applyRings(run.rings, {
      line: ls.line, chains: ls.chains, firstSpin: p.spinsUsed === 1, lastSpin: p.spinsLeft === 0 && ls.extraSpins === 0,
      gold: run.gold, ringSlots: run.ringSlots, rand, mythics,
    }, ls.points, ls.mult, p.rule?.id === 'ringLock' ? 0 : -1);
    const t = safeRound(rr.points * rr.mult);
    const ln = lines.length;
    lines.push({ id, rows, line: ls.line, points: Math.round(rr.points), mult: Math.round(rr.mult * 100) / 100, total: t });
    if (ls.steps.length || t > 0) {
      steps.push(...ls.steps.map((st) => ({ ...st, ln })), ...rr.triggers.map((tr) => ({ kind: 'ring' as const, index: tr.index, text: tr.text, p: tr.p, m: tr.m, ln })));
      steps.push({ kind: 'line', total: t, p: Math.round(rr.points), m: Math.round(rr.mult * 100) / 100, ln });
    }
    total = safeRound(total + t);
    gold += ls.gold + rr.gold;
    hearts += ls.extraSpins;
    jackpot ||= ls.jackpot;
    for (const i of ls.bombs) {
      const k = cellIndex(p.strips[i], p.stops[i]!, rows[i]);
      boom.set(`${i}:${k}`, [i, k]);
    }
  }
  const best = lines.reduce((a, b) => (b.total > a.total ? b : a), lines[0]);
  const extraSpins = Math.min(1, hearts);
  const res: SpinResult = {
    line: p.stops.map((pos, i) => p.strips[i][pos!]), lines, points: best.points, mult: best.mult, total, steps, gold,
    extraSpins, jackpot, basePoints: best.points, baseMult: best.mult,
  };
  p.last = res;
  p.score = safeRound(p.score + total);
  p.spinsLeft += extraSpins;
  if (res.gold > 0) {
    run.gold += res.gold;
    run.stats.goldEarned += res.gold;
  }
  // Bomben explodieren: das Feld verschwindet (Ebene: beim nächsten Dreh, Walze: sofort)
  p.boom = [...boom.values()];
  for (const [i] of p.boom) {
    const rs = run.reels[i]?.strip;
    if (rs && rs.includes('bomb') && rs.length > 3) rs.splice(rs.indexOf('bomb'), 1);
  }
  if (jackpot) {
    p.jackpots++;
    run.stats.jackpots++;
    if (x.has('ascendant')) run.permMult = Math.round(run.permMult * 1.1 * 1000) / 1000;
    x.emit({ kind: 'sound', sound: 'jackpot' });
  }
  run.stats.spins++;
  run.stats.bestSpin = Math.max(run.stats.bestSpin, total);
  run.stats.bestMult = Math.max(run.stats.bestMult, ...lines.map((l) => l.mult));
  x.s.meta.bestSpin = Math.max(x.s.meta.bestSpin, total);
  if (total >= p.target * 0.5) x.emit({ kind: 'shake', big: total >= p.target });
  if (p.score >= p.target) return levelCleared(x);
  if (p.spinsLeft <= 0) {
    const ph = run.rings.findIndex((r) => r.key === 'phoenix');
    if (ph >= 0) {
      run.rings.splice(ph, 1);
      x.emit({ kind: 'popup', text: 'PHÖNIX RETTET DICH!', big: true });
      return levelCleared(x);
    }
    x.emit({ kind: 'sound', sound: 'fail' });
    run.screen = 'gameover';
    finishRun(x, 'gameover');
  }
}

function safeRound(v: number) {
  return Number.isFinite(v) ? Math.round(v) : Number.MAX_VALUE;
}

function levelCleared(x: Ctx) {
  const run = x.run;
  const p = run.play!;
  const cap = x.has('piggy') ? 10 : 5;
  const base = [3, 4, 5][posInAct(run.level) - 1] - (run.ascension >= 2 ? 1 : 0);
  const interest = Math.min(cap, Math.floor(run.gold / 5));
  run.payout = { base, spins: p.spinsLeft, interest, total: base + p.spinsLeft + interest };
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

const PACK_PRICE: Record<PackKind, number> = { symbol: 4, ring: 6, relic: 8 };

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
  const pool = Object.keys(RELICS).filter((k) => !run.relics.includes(k) && !exclude.includes(k) && !(k === 'extraReel' && run.reels.length >= MAX_REELS));
  return rarityPick(x, pool, (k) => RELICS[k].rarity);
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
  const kinds: PackKind[] = ['symbol', 'ring', 'relic'];
  for (let i = 0; i < 2; i++) {
    const k = x.pick(kinds);
    items.push({ id: x.nid('s'), kind: 'pack', pack: k, price: Math.round(PACK_PRICE[k] * pm), sold: false });
  }
  items.push({ id: x.nid('s'), kind: 'service', service: 'remove', price: Math.round(3 * pm), sold: false });
  items.push({ id: x.nid('s'), kind: 'service', service: 'upgrade', price: Math.round(5 * pm), sold: false });
  const nextLine = LINE_ORDER.find((l) => !run.lines.includes(l));
  if (nextLine) items.push({ id: x.nid('s'), kind: 'service', service: 'line', price: Math.round((6 + 4 * (run.lines.length - 1)) * pm), sold: false });
  if (run.reels.length < MAX_REELS) items.push({ id: x.nid('s'), kind: 'service', service: 'reel', price: Math.round((12 + 8 * (run.reels.length - 3)) * pm), sold: false });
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
    case 'pack':
      charge(x, id);
      openPack(x, it.pack);
      break;
    case 'service':
      if (it.service === 'slot') {
        charge(x, id);
        run.ringSlots++;
      } else if (it.service === 'line') {
        const next = LINE_ORDER.find((l) => !run.lines.includes(l));
        if (!next) invalid();
        charge(x, id);
        run.lines.push(next);
      } else if (it.service === 'reel') {
        if (run.reels.length >= MAX_REELS) invalid();
        charge(x, id);
        run.reels.push({ id: x.nid('r'), strip: [...x.pick(run.reels).strip] });
      } else if (it.service === 'remove') run.pending = { kind: 'removeSymbol', itemId: id };
      else run.pending = { kind: 'upgradeSymbol', itemId: id };
      return;
  }
  x.emit({ kind: 'sound', sound: 'buy' });
}

function addRelic(x: Ctx, k: string) {
  const run = x.run;
  run.relics.push(k);
  if (k === 'extraReel' && run.reels.length < MAX_REELS) run.reels.push({ id: x.nid('r'), strip: [...x.pick(run.reels).strip] });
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
      options.push({ kind: 'symbol', sym: pool[k], count: x.rnd() < 0.3 ? 2 : 1 });
    }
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
  if (o.kind === 'symbol') {
    run.pending = { kind: 'symbolTarget', sym: o.sym, count: o.count };
    return;
  }
  if (o.kind === 'ring') {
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

function chooseReel(x: Ctx, reelId: string) {
  const run = x.run;
  const p = run.pending;
  const reel = run.reels.find((r) => r.id === reelId);
  if (!p || !reel) invalid();
  if (p.kind === 'symbolTarget') {
    for (let i = 0; i < p.count; i++) reel.strip.push(p.sym);
    return finishPack(x);
  }
  if (p.kind === 'removeSymbol' && !p.reelId) {
    if (reel.strip.length <= 3) invalid();
    p.reelId = reelId;
    return;
  }
  invalid();
}

function chooseSymbol(x: Ctx, index: number) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'removeSymbol' || !p.reelId) invalid();
  const reel = run.reels.find((r) => r.id === p.reelId)!;
  if (reel.strip.length <= 3 || !reel.strip[index]) invalid();
  charge(x, p.itemId);
  reel.strip.splice(index, 1);
  run.pending = null;
}

function chooseSymType(x: Ctx, sym: Sym) {
  const run = x.run;
  const p = run.pending;
  if (!p || p.kind !== 'upgradeSymbol' || sym === 'blank' || !run.reels.some((r) => r.strip.includes(sym))) invalid();
  charge(x, p.itemId);
  run.symLevels[sym] = (run.symLevels[sym] ?? 0) + 1;
  run.pending = null;
}

// ================================================================ Speichern

export function serialize(s: GameState): string {
  return JSON.stringify({ ...s, events: [] });
}

export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (!s.meta || typeof s.version !== 'number') return null;
    if (s.version === 6) {
      // Build 11: eine Gewinnlinie, Bomben-Liste neu
      s.version = SAVE_VERSION;
      if (s.run) {
        s.run.lines ??= ['mid'];
        if (s.run.play) s.run.play.boom = [];
        if (s.run.play?.last && !s.run.play.last.lines) s.run.play.last = null;
      }
    }
    if (s.version !== SAVE_VERSION) {
      // Spielstände der Kampf-Version: Splitter-Stand mitnehmen, alles andere neu
      const old = s.meta as unknown as { shards?: number; totalShards?: number; runs?: number; prestiges?: number };
      return {
        ...initialState(s.rng),
        meta: { ...defaultMeta(), shards: old.shards ?? 0, totalShards: old.totalShards ?? 0, runs: old.runs ?? 0, prestiges: old.prestiges ?? 0 },
      };
    }
    s.meta = { ...defaultMeta(), ...s.meta };
    s.events = [];
    return s;
  } catch {
    return null;
  }
}
