import {
  ARCHETYPES, BLIGHTS, ENEMIES, FACE_INFO, FACE_POOL, FLOORS_PER_ACT, META_UPGRADES, PACK_TIERS, RELICS,
  STORY_FLOORS, SYMBOL_BASE, SYMBOL_POOL, SYMBOLS,
} from './data';
import { fmt, fmtMult, safe } from './format';
import { applyRings, MAX_RING_SLOTS, RING_PRICE, RINGS, ringSellValue } from './rings';
import {
  ALT_DIE, effectiveRelics, EVOLUTIONS, masteryLevel, RELIC_TAGS, RING_TAGS, SET_STEPS, SETS, SIGNATURE_RING, SKILLS, TALENTS, TREE_BY_ID,
  ULT_GAIN, ULT_MAX, xpForKill, xpToNext, type SetId, type TalentTag,
} from './progression';
import type {
  ArchetypeId, Combat, Die, Enemy, Face, FxEvent, GameState, Intent, Meta, PackKind, PackOption, ReelState, RingInst, Run,
  RunSummary, ShopItem, Sym,
} from './types';

export const SAVE_VERSION = 4;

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
  src?: 'dagger' | 'barrage' | 'bolt';
}

/** Modifikatoren aus Talenten, Sets, Lizenz und Skills/Ults für eine Auslösung. */
export interface PayMods {
  fireX2?: boolean;
  boltHits?: number;
  boltAdd?: number;
  boltMul?: number;
  boltChill?: number;
  comboBonus?: number;
  skullPct?: number;
  gemBase?: number;
  flameAdd?: number;
  poisonAdd?: number;
  noBombSelf?: boolean;
  trueMul?: number;
  trueAdd?: number;
  barrageHits?: number;
  firstDaggerX2?: boolean;
  doubleStab?: boolean;
  vortexAdd?: number;
  fourLeaf?: number;
  riskRoll?: number;
  nearMiss?: boolean;
  goldRush?: number;
  prism?: boolean;
  blankBlock?: number;
  extraMultPerSym?: number;
  heartAdd?: number;
  bonus?: number[]; // fester Grundwert-Bonus pro Walzenposition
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
  jackpots: number;
  bombChains: number;
  bombs: number;
  daggerChain: boolean;
  flameChain: boolean;
  boltChains: number;
  popups: { text: string; tone: FxEvent['tone']; big: boolean }[];
}

export interface PaylineCtx {
  relics: string[];
  edge: number;
  power: number;
  symLevels: Partial<Record<Sym, number>>;
  enemyMaxHp: number;
  pmult: number; // player multiplier (turn ×, permanent ×, relics, weak)
  mods?: PayMods;
}

/**
 * Resolve the combat slot payline. Additive part first (flat values per chain), then the multiplicative part:
 * MULT = pmult × Π(gem chains) × Π(Lucky-7 jackpots). Dagger hits, Flame and Skull damage are × MULT.
 * See DEVELOPMENT_PROTOCOL.md §4 for every formula.
 */
export function resolvePayline(rawSyms: Sym[], ctx: PaylineCtx): PaylineResult {
  const has = (r: string) => ctx.relics.includes(r);
  const md = ctx.mods ?? {};
  const lineSyms = has('blackHole') ? rawSyms.map((s) => (s === 'blank' ? 'mult' : s)) : rawSyms;
  const syms: Sym[] = md.prism ? lineSyms.map((s) => (s === 'gem' ? 'mult' : s)) : lineSyms;
  const lvl = (s: Sym) => 1 + 0.5 * (ctx.symLevels[s] ?? 0);
  const wildBonus = has('wildHeart') ? 1 : 0.5;
  const combo = (n: number) => comboMult(n) + (md.comboBonus ?? 0);
  const chains = findChains(syms);
  const gemBase = md.gemBase ?? SYMBOL_BASE.gem;
  const chainBonus = (c: Chain) => {
    let b = 0;
    for (let k = c.start; k < c.start + c.n; k++) b += md.bonus?.[k] ?? 0;
    return b;
  };
  const out: PaylineResult = {
    chains, hits: [], trueDmg: 0, block: 0, gold: 0, poison: 0, bleed: 0, heal: 0, respins: 0, nudges: 0, bonusCapAdd: 0,
    crits: 0, maxChain: 0, edge: ctx.edge, edgeConsumed: 0, mult: 1, popups: [],
    selfDmg: 0, powerGain: 0, chill: 0, locks: 0, statusMult: 1, moonBlock: 0,
    jackpots: 0, bombChains: 0, bombs: 0, daggerChain: false, flameChain: false, boltChains: 0,
  };
  const uniqueOnLine = new Set(syms.filter((x) => x !== 'blank')).size;
  let goldDouble = false;
  let chainMult = 1;
  const rawHits: { per: number; pierce: number; count: number; src: Hit['src'] }[] = [];
  let rawTrue = 0;
  const amount = (s: Sym, c: Chain, base: number) => (base * lvl(s) * c.n + chainBonus(c)) * (combo(c.n) + wildBonus * c.wilds);
  let firstDagger = md.firstDaggerX2 ?? false;

  for (const c of chains) {
    out.maxChain = Math.max(out.maxChain, c.n);
    if (c.n >= 2) out.popups.push({ text: `KOMBO x${c.n}!`, tone: c.n >= 3 ? 'crit' : 'info', big: c.n >= 3 });
    switch (c.sym) {
      case 'dagger': {
        const base = (SYMBOL_BASE.dagger + (has('whetstone') ? 1 : 0)) * lvl('dagger') + ctx.power + chainBonus(c) / c.n;
        out.edge += c.n - c.wilds;
        if (c.n === 1) {
          rawHits.push({ per: base, pierce: 0, count: 1, src: 'dagger' });
        } else {
          const n = md.doubleStab && c.n === 2 ? 3 : c.n;
          const sky = has('skyCutter');
          const count = n + Math.floor(out.edge / 2) + (md.barrageHits ?? 0) + (sky ? 3 : 0);
          let per = Math.ceil(base * (1 + 0.25 * (n - 1) + wildBonus * c.wilds + (md.comboBonus ?? 0)));
          if (firstDagger) {
            per *= 2;
            firstDagger = false;
            out.popups.push({ text: 'MEUCHELMORD ×2', tone: 'crit', big: true });
          }
          rawHits.push({ per, pierce: has('serrated') || sky ? 1 : 0.5, count, src: 'barrage' });
          out.daggerChain = true;
          out.edgeConsumed += sky ? Math.ceil(out.edge / 2) : out.edge;
          out.popups.push({ text: `HAGEL ${count} TREFFER`, tone: 'dmg', big: n >= 3 });
          if (!has('infinityEdge')) out.edge = sky ? Math.floor(out.edge / 2) : 0;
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
        out.poison += amount('poison', c, SYMBOL_BASE.poison + (has('gland') ? 1 : 0) + (md.poisonAdd ?? 0));
        break;
      case 'bleed':
        out.bleed += amount('bleed', c, SYMBOL_BASE.bleed + (has('lancet') ? 1 : 0));
        break;
      case 'flame':
        rawTrue += amount('flame', c, SYMBOL_BASE.flame + (has('kindling') ? 2 : 0) + (md.flameAdd ?? 0)) * (md.fireX2 ? 2 : 1);
        if (c.n >= 2) out.flameChain = true;
        break;
      case 'heart':
        out.heal += amount('heart', c, SYMBOL_BASE.heart + (md.heartAdd ?? 0)) * (has('leech') ? 2 : 1);
        break;
      case 'gem': {
        const m = 1 + amount('gem', c, gemBase);
        chainMult *= m;
        out.gold += c.n;
        out.popups.push({ text: `JUWEL ${fmtMult(m)}`, tone: 'mult', big: m >= 2 });
        break;
      }
      case 'skull':
        rawTrue += (amount('skull', c, md.skullPct ?? (has('executioner') ? 7 : SYMBOL_BASE.skull)) / 100) * ctx.enemyMaxHp;
        break;
      case 'clover':
        out.respins += c.n;
        out.nudges += c.n;
        if (md.fourLeaf) {
          out.edge += c.n * md.fourLeaf;
          out.gold += 2 * c.n * md.fourLeaf;
        }
        if (c.n >= 3 && has('cloverEngine')) {
          out.respins += 3;
          out.bonusCapAdd += 1;
          out.popups.push({ text: 'KLEE-MOTOR!', tone: 'heal', big: true });
        }
        break;
      case 'seven': {
        const need = has('jackpot') ? 2 : 3;
        if (c.n >= need) {
          const m0 = c.n >= 5 ? 7 : c.n >= 4 ? 5 : c.n >= 3 ? 3 : 2;
          const m = has('platinum7') ? Math.max(5, m0 + 2) : m0;
          if (has('platinum7')) out.gold += 25;
          out.jackpots++;
          chainMult *= m * lvl('seven');
          out.popups.push({ text: `JACKPOT ×${m * lvl('seven')}!`, tone: 'gold', big: true });
        } else {
          out.gold += SYMBOL_BASE.seven * c.n * lvl('seven');
        }
        break;
      }
      case 'bomb': {
        const star = has('starBomb');
        rawTrue += amount('bomb', c, star ? 15 : SYMBOL_BASE.bomb + (has('fuse') ? 3 : 0)) * (md.fireX2 ? 2 : 1);
        if (!has('blastShield') && !md.noBombSelf) out.selfDmg += c.n - c.wilds;
        out.bombs += c.n - c.wilds;
        if (c.n >= 2) out.bombChains++;
        if ((star && c.n >= 2) || (!star && c.n >= 3 && has('supernova'))) {
          chainMult *= 3;
          out.popups.push({ text: star ? 'STERNENBOMBE ×3!' : 'SUPERNOVA ×3!', tone: 'crit', big: true });
        }
        break;
      }
      case 'bolt': {
        const per = Math.ceil(((SYMBOL_BASE.bolt + (has('copperWire') ? 2 : 0)) * lvl('bolt') + (md.boltAdd ?? 0) + chainBonus(c) / c.n) * (combo(c.n) + wildBonus * c.wilds) * (md.boltMul ?? 1));
        const count = c.n + (has('stormRod') ? 2 : 0) + (md.boltHits ?? 0);
        rawHits.push({ per, pierce: 1, count, src: 'bolt' });
        out.boltChains++;
        out.chill += md.boltChill ?? 0;
        out.popups.push({ text: `BLITZ ${count}×`, tone: 'crit', big: c.n >= 3 });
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
        const m = (n >= 3 ? 3 : n === 2 ? 2 : 1.5) + (md.vortexAdd ?? 0);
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
        if (md.goldRush) chainMult *= 1 + 0.2 * md.goldRush * (c.n - c.wilds);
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
  // ---- Zusätze aus Talenten/Ults, die die ganze Linie betrachten
  const raw = rawSyms;
  if (md.prism) {
    const g = lineSyms.filter((y) => y === 'gem').length;
    if (g > 0) {
      chainMult *= (1 + gemBase * lvl('gem')) ** g;
      out.gold += g;
    }
  }
  if (md.nearMiss && out.jackpots === 0 && raw.filter((y) => y === 'seven').length >= 2) {
    chainMult *= 1.5;
    out.popups.push({ text: 'KNAPP DANEBEN ×1.5', tone: 'gold', big: false });
  }
  const blanks = raw.filter((y) => y === 'blank').length;
  if (md.riskRoll && blanks) out.gold += 2 * md.riskRoll * blanks;
  if (md.blankBlock && blanks) out.block += md.blankBlock * blanks;
  if (md.extraMultPerSym) {
    const n = raw.filter((y) => y !== 'blank').length;
    if (n > 0) chainMult *= 1 + md.extraMultPerSym * n;
  }
  if (rawTrue > 0 && md.trueAdd) rawTrue += md.trueAdd;
  rawTrue *= md.trueMul ?? 1;
  const M = safe(ctx.pmult * chainMult);
  out.mult = M;
  out.hits = rawHits.map((h) => ({ dmg: safe(Math.round(h.per * M)), pierce: h.pierce, count: h.count, src: h.src }));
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
  const rel = effectiveRelics(run.relics);
  const has = (r: string) => rel.includes(r);
  const tb = c.tb ?? {};
  const curse = 1 + 0.15 * (run.talents?.curseEater ?? 0) * run.blights.length;
  const frozen = tb.zero && (c.enemy.frozen ?? 0) > 0 ? 3 : 1;
  const locked = tb.lockMul ? 1.5 ** c.reels.filter((r) => r.locked).length : 1;
  return safe(
    c.turnMult * run.permMult * (has('crown') ? 2 : 1) * (has('goldenGun') ? 1 + run.gold / 100 : 1) * (c.playerWeak > 0 ? 0.75 : 1) *
      curse * frozen * locked,
  );
}

// ================================================================ progression helpers

/** Anzahl Relikte + Ringe mit einem Tag des Sets. */
export function setCount(run: Run, set: SetId): number {
  const tags = SETS[set].tags;
  const hit = (t: string[] | undefined) => !!t && t.some((x) => (tags as string[]).includes(x));
  return run.relics.filter((r) => hit(RELIC_TAGS[r])).length + run.rings.filter((r) => hit(RING_TAGS[r.key])).length;
}

/** Erreichte Set-Stufe 0..3 (3/5/7 Teile). */
export function setTier(run: Run, set: SetId): number {
  const n = setCount(run, set);
  return SET_STEPS.filter((k) => n >= k).length;
}

export function skillCooldown(meta: Meta, run: Run): number {
  const base = SKILLS[run.archetype].cd;
  return masteryOf(meta, run.archetype).lv >= 4 ? Math.max(1, base - 1) : base;
}

export function masteryOf(meta: Meta, hero: ArchetypeId) {
  return meta.heroMastery?.[hero] ?? { xp: 0, lv: 1, loadout: 0 as 0 | 1 };
}

export function hasNode(meta: Meta, id: string) {
  return meta.unlockedNodes?.includes(id) ?? false;
}

/** Ein Stups darf die Walze um 2 Felder bewegen (Feingefühl oder Lizenz M3). */
export function canNudge2(meta: Meta, run: Run) {
  return (run.talents?.finesse ?? 0) > 0 || hasNode(meta, 'M3');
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
    runs: 0, bestFloor: 0, bestCombo: 0, prestiges: 0, unlockedNodes: [], heroMastery: {},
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
  | { type: 'nudge'; reel: number; dir: 1 | -1 | 2 | -2 }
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
  | { type: 'useSkill' }
  | { type: 'targetSkill'; index: number }
  | { type: 'useUlt' }
  | { type: 'pickTalent'; index: number }
  | { type: 'unlockNode'; id: string }
  | { type: 'swapReels'; reel: number }
  | { type: 'setLoadout'; hero: ArchetypeId; loadout: 0 | 1 }
  | { type: 'resetSkill' }
  | { type: 'rerollShop' }
  | { type: 'rerollPack' }
  | { type: 'forgeExtra' }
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
    return effectiveRelics(this.run.relics).includes(r);
  }
  tal(id: string) {
    return this.run.talents[id] ?? 0;
  }
  node(id: string) {
    return hasNode(this.s.meta, id);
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
    case 'unlockNode': {
      const m = s.meta;
      const n = TREE_BY_ID[a.id];
      if (!n || m.unlockedNodes.includes(n.id) || m.shards < n.cost || !n.requires.every((r) => m.unlockedNodes.includes(r))) invalid();
      m.shards -= n.cost;
      m.unlockedNodes.push(n.id);
      return;
    }
    case 'setLoadout': {
      const ms = masteryOf(s.meta, a.hero);
      if (ms.lv < 2) invalid();
      s.meta.heroMastery[a.hero] = { ...ms, loadout: a.loadout };
      return;
    }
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
      const v = sellValue(x, r.key);
      gainGold(x, v);
      x.emit({ kind: 'popup', text: `VERKAUFT +${v} G`, tone: 'gold', target: 'center' });
      return;
    }
    case 'chooseRingReplace': {
      const p = run.pending;
      if (!p || p.kind !== 'ringReplace' || !run.rings[a.index]) invalid();
      gainGold(x, sellValue(x, run.rings[a.index].key));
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
      if (!r || c.fired || c.nudges <= 0 || r.forced || r.locked || c.pendingTarget) invalid();
      if (Math.abs(a.dir) === 2 && !canNudge2(s.meta, run)) invalid();
      const len = c.strips[a.reel].length;
      r.pos = (((r.pos + a.dir) % len) + len) % len;
      c.nudges--;
      c.nudgesUsed++;
      if (x.tal('whetMaster')) c.edge += x.tal('whetMaster');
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
      if (c.fired || c.pendingTarget) invalid();
      if (x.tal('freeSpin') && !c.cb.freeSpin) {
        c.cb.freeSpin = 1;
        x.emit({ kind: 'popup', text: 'FREIDREH!', tone: 'heal', target: 'center' });
      } else if (c.respins > 0) {
        c.respins--;
      } else if (x.tal('bloodToll') && run.hp > 3) {
        run.hp -= 3;
        x.emit({ kind: 'popup', text: '-3 LP BLUTZOLL', tone: 'hurt', target: 'player' });
      } else invalid();
      spinReels(x, c, false);
      return;
    }
    case 'useSkill':
      return useSkill(x);
    case 'targetSkill':
      return targetSkill(x, a.index);
    case 'useUlt':
      return useUlt(x);
    case 'pickTalent':
      return pickTalent(x, a.index);
    case 'swapReels': {
      const c = combat(x);
      const b = a.reel + 1;
      if (!x.node('M7') || c.fired || c.tb.swapped || c.pendingTarget || a.reel < 0 || b >= c.reels.length) invalid();
      [c.strips[a.reel], c.strips[b]] = [c.strips[b], c.strips[a.reel]];
      [c.reels[a.reel], c.reels[b]] = [c.reels[b], c.reels[a.reel]];
      [run.reels[a.reel], run.reels[b]] = [run.reels[b], run.reels[a.reel]];
      c.tb.swapped = 1;
      x.emit({ kind: 'popup', text: 'WALZEN GETAUSCHT', tone: 'info', target: 'center' });
      return;
    }
    case 'resetSkill': {
      const c = combat(x);
      if (!x.node('S5') || c.cb.s5 || c.skillCd <= 0 || run.hp <= 5) invalid();
      run.hp -= 5;
      c.skillCd = 0;
      c.cb.s5 = 1;
      x.emit({ kind: 'popup', text: '-5 LP · SKILL BEREIT', tone: 'hurt', target: 'player' });
      return;
    }
    case 'rerollShop': {
      if (run.screen !== 'shop' || run.pending) invalid();
      const free = x.node('T2') && !run.counters.shopRerolled;
      const price = free ? 0 : shopRerollPrice(run);
      if (run.gold < price) invalid();
      run.gold -= price;
      run.counters.shopRerolled = (run.counters.shopRerolled ?? 0) + 1;
      run.shop = makeShop(x);
      return;
    }
    case 'rerollPack': {
      if (run.screen !== 'pack' || !run.pack || run.pending || !x.node('T3') || run.flags.packRerolled) invalid();
      run.flags.packRerolled = true;
      run.stats.packsOpened--;
      const devil = run.flags.devilPact;
      openPack(x, run.pack.kind, run.packReturn);
      run.flags.devilPact = devil;
      return;
    }
    case 'forgeExtra':
      if (run.screen !== 'forge' || !run.forgeUsed || !x.node('T6') || run.counters.forgeExtra || run.gold < 10) invalid();
      run.gold -= 10;
      run.counters.forgeExtra = 1;
      run.forgeUsed = false;
      return;
    case 'fire':
      return fire(x);
    case 'endTurn':
      return endTurn(x);
    case 'collectReward':
      if (run.levelUp) invalid();
      return collectReward(x);
    case 'visit':
      if (run.screen !== 'crossroads') invalid();
      if (a.node === 'shop') {
        run.counters.shopRerolled = 0;
        return goTo(x, 'shop');
      }
      run.forgeUsed = false;
      run.counters.forgeExtra = 0;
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
      run.flags.devilPact = false;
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
      heal(x, Math.ceil(run.maxHp * 0.35 * (x.node('M6') ? 1.6 : 1)));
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
  const m = s.meta;
  const hp = def.hp + m.vitality * 5 - (ascension >= 5 ? 6 : 0) + (hasNode(m, 'K5') ? 6 : 0);
  const run: Run = {
    archetype: id, ascension, floor: 1, hp, maxHp: hp, gold: def.gold + (hasNode(m, 'T1') ? 15 : 0),
    dice: [], reels: [], relics: [...def.relics], rings: [], ringSlots: hasNode(m, 'T7') ? 5 : 4, symLevels: {}, permMult: 1, blights: [], endless: false,
    screen: 'combat', combat: null, shop: [], forgeUsed: false, pack: null,
    packReturn: 'crossroads', pending: null, reward: null, idSeq: 0, summary: null,
    stats: {
      damageDealt: 0, highestCombo: 0, highestHit: 0, highestMult: 1, goldEarned: 0, enemiesKilled: 0, bossesKilled: 0, turns: 0, crits: 0,
      packsOpened: 0, ringsTriggered: 0,
    },
    ...freshProgress(),
  };
  s.run = run;
  const ms = masteryOf(m, id);
  def.dice.forEach((faces, i) => {
    const use = i === 1 && ms.lv >= 2 && ms.loadout === 1 ? ALT_DIE[id] : faces;
    run.dice.push({ id: x.nid('d'), faces: use.map((fc) => ({ ...fc })), level: 0 });
  });
  for (const strip of def.reels) run.reels.push({ id: x.nid('r'), strip: [...strip] });
  if (hasNode(m, 'M4')) run.reels[0].strip.push('clover');
  if (ms.lv >= 3) run.rings.push(newRing(x, SIGNATURE_RING[id]));
  m.runs++;
  startCombat(x, false);
  if (hasNode(m, 'T8')) openPack(x, 'ring', 'combat');
}

/** Startwerte der Lauf-Progression (auch für alte Spielstände). */
export function freshProgress() {
  return {
    lv: 1, xp: 0, xpToNext: xpToNext(1), talents: {}, evolutions: [], flags: {}, counters: {}, levelUp: null, ultBank: 0,
  } satisfies Partial<Run>;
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
  const edge = (x.has('sharpMind') ? 3 : 0) + (x.node('K1') ? 2 : 0) + (setTier(run, 'blade') >= 1 ? 2 : 0);
  const power = (x.node('K8') ? 1 : 0) + (x.has('galaxyAtlas') ? Math.floor((run.counters.lastPower ?? 0) * 0.5) : 0);
  const block = (x.has('warChest') ? Math.min(50, Math.floor(run.gold * 0.2)) : 0) + 8 * x.tal('fortress');
  run.combat = {
    enemy, turn: 0, dice: [], strips, reels: strips.map(() => ({ pos: 0, locked: false, forced: null })),
    locks: 0, nudges: 0, respins: 0, fired: false, bonusFires: 0, bonusCap: 2, edge, power, turnMult: 1,
    firesThisCombat: 0, nudgesUsed: 0, playerBlock: block, playerPoison: 2 * blightStacks(run, 'toxic'), playerWeak: blightStacks(run, 'cursed'), rollKey: 0, spinKey: 0,
    log: [`${def.name} erscheint!`],
    skillCd: 0, ultCharge: Math.min(ULT_MAX, run.ultBank), ultUsedThisTurn: false, tb: {}, cb: {}, lastDie: null,
  };
  run.screen = 'combat';
  startPlayerTurn(x);
}

function spinReels(x: Ctx, c: Combat, all: boolean) {
  const pre = c.foresight?.shift();
  if (c.foresight && c.foresight.length === 0) c.foresight = undefined;
  c.reels.forEach((r: ReelState, i) => {
    if (all) {
      r.locked = false;
      r.forced = null;
    }
    if (r.locked || r.forced) return;
    r.pos = pre?.[i] !== undefined ? pre[i] % c.strips[i].length : x.int(c.strips[i].length);
  });
  c.spinKey++;
  if (x.has('singularityCore') && !c.reels.some((_, i) => visibleSym(c, i) === 'blank')) {
    c.turnMult = safe(c.turnMult + 0.5);
    x.emit({ kind: 'popup', text: `KERN: ZUG ${fmtMult(c.turnMult)}`, tone: 'mult', target: 'center' });
  }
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
  const prevTb = c.tb;
  // Zug 1 behält den Start-Block (Kriegskasse, Festung)
  const kept = c.turn === 1 || prevTb.keepBlock ? c.playerBlock : x.has('barricade') ? Math.floor(c.playerBlock / 2) : 0;
  c.playerBlock = Math.max(kept, Math.min(c.playerBlock, 5 * x.tal('ironReserve')), Math.min(c.playerBlock, c.cb.permBlock ?? 0));
  c.tb = {};
  c.ultUsedThisTurn = false;
  if (c.turn > 1 && c.skillCd > 0) c.skillCd--;
  if (x.tal('corrosive') && c.enemy.poison > 0 && c.enemy.block > 0) c.enemy.block = Math.max(0, c.enemy.block - c.enemy.poison * x.tal('corrosive'));
  if ((c.enemy.chill ?? 0) >= 6) run.counters.frostTurns = (run.counters.frostTurns ?? 0) + 1;
  if (c.playerPoison > 0) {
    run.hp -= c.playerPoison;
    x.emit({ kind: 'popup', text: `-${fmt(c.playerPoison)} GIFT`, tone: 'poison', target: 'player' });
    c.playerPoison--;
    if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', 'Gift');
  }
  const first = c.turn === 1;
  const perp = x.has('perpetuum') ? 2 : 0;
  const adren = x.tal('adrenaline') && run.hp < run.maxHp * 0.3 ? 1 : 0;
  c.locks = Math.max(0, 1 + (x.has('clamp') ? 1 : 0) + perp + (first && x.node('M2') ? 1 : 0) - blightStacks(run, 'sealed'));
  c.nudges = Math.max(0, 1 + (x.has('gear') ? 1 : 0) + perp + adren + (first && x.node('M1') ? 1 : 0) + (c.cb.nextNudge ?? 0) - blightStacks(run, 'rusted'));
  c.respins = Math.max(0, 1 + (x.has('secondWind') ? 1 : 0) + (x.has('chronos') ? 1 : 0) + perp + adren + (x.node('M8') ? 1 : 0) - blightStacks(run, 'hexed'));
  c.cb.nextNudge = 0;
  c.fired = false;
  c.bonusFires = 0;
  c.bonusCap = 2 + (x.has('echo') ? 2 : 0) + (x.has('chronos') ? 1 : 0);
  c.turnMult = 1;
  rollDice(x, c);
  if (x.tal('pairBonus')) {
    const kinds = c.dice.map((d) => `${d.face.kind}${d.face.v}`);
    if (new Set(kinds).size < kinds.length) {
      c.respins++;
      x.emit({ kind: 'popup', text: 'PASCH! +1 NACHDREH', tone: 'heal', target: 'center' });
    }
  }
  spinReels(x, c, true);
}

function heal(x: Ctx, v: number): number {
  const run = x.run;
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + v);
  if (run.hp > before) x.emit({ kind: 'popup', text: `+${fmt(run.hp - before)} LP`, tone: 'heal', target: 'player' });
  const over = Math.max(0, before + v - run.maxHp);
  const c = run.combat;
  if (over > 0 && c && x.has('bloodChalice')) {
    c.playerBlock = safe(c.playerBlock + over);
    c.cb.permBlock = safe((c.cb.permBlock ?? 0) + over);
    x.emit({ kind: 'popup', text: `KELCH +${fmt(over)} BLK`, tone: 'block', target: 'player' });
  }
  return run.hp - before;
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
  const c = combat(x);
  const d = c.dice[index];
  if (!d || d.used || c.pendingTarget) invalid();
  d.used = true;
  const pip = x.tal('extraPip');
  const face: Face = pip && d.face.v > 0 ? { ...d.face, v: d.face.v + (d.face.kind === 'xmult' ? 5 * pip : d.face.kind === 'skull' ? 0 : pip) } : d.face;
  if (x.tal('quickRoll') && !c.tb.firstDie) {
    c.tb.firstDie = 1;
    c.playerBlock += 3 * x.tal('quickRoll');
  }
  chargeUlt(x, ULT_GAIN.die);
  c.lastDie = { ...face };
  applyFace(x, face, index);
}

/** Wendet eine Würfelseite an (direkt genutzt oder per Konstellation kopiert). */
function applyFace(x: Ctx, face: Face, index: number) {
  const run = x.run;
  const c = run.combat!;
  const v = face.v;
  const pm = playerMult(run, c);
  const k4 = x.node('K4') ? 1 : 0;
  const pop = (text: string, tone: FxEvent['tone'], target: FxEvent['target'] = 'center') => x.emit({ kind: 'popup', text, tone, target });
  switch (face.kind) {
    case 'atk': {
      const dealt = dealToEnemy(x, safe(Math.round((v + (x.has('loaded') ? 2 : 0)) * pm)), 0);
      pop(`-${fmt(dealt)}`, 'dmg', 'enemy');
      break;
    }
    case 'fire': {
      const dealt = dealToEnemy(x, safe(Math.round(v * pm * (c.tb.fireX2 ? 2 : 1))), 1);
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
      c.enemy.poison += v + k4;
      pop(`+${v + k4} GIFT`, 'poison', 'enemy');
      break;
    case 'bleed':
      c.enemy.bleed += v + k4;
      pop(`+${v + k4} BLUT`, 'dmg', 'enemy');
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
      const dealt = dealToEnemy(x, safe(Math.round(v * pm * (c.tb.fireX2 ? 2 : 1))), 1);
      pop(`BUMM -${fmt(dealt)}`, 'dmg', 'enemy');
      if (!x.has('blastShield') && setTier(run, 'fire') < 2) {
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
  if (!d || d.used || !r || !sym || c.fired || c.pendingTarget) invalid();
  d.used = true;
  r.forced = sym;
  c.tb[`slot${reel}`] = 1;
  chargeUlt(x, ULT_GAIN.die);
  c.lastDie = { ...d.face };
  const k3 = x.node('K3') && !c.cb.k3;
  if (k3) c.cb.k3 = 1;
  if (d.face.kind === 'infuse' || x.has('infuser') || k3) {
    run.reels[reel].strip.push(sym);
    c.strips[reel].push(sym);
    x.emit({ kind: 'popup', text: `INFUNDIERT! +${SYMBOLS[sym].name.toUpperCase()}`, tone: 'mult', target: 'center' });
  } else {
    x.emit({ kind: 'popup', text: 'ERZWUNGEN!', tone: 'info', target: 'center' });
  }
}

/** Modifikatoren der aktuellen Auslösung aus Talenten, Sets, Lizenz und Zug-Buffs. */
function payMods(x: Ctx, c: Combat): PayMods {
  const run = x.run;
  const tb = c.tb;
  const tier = (k: SetId) => setTier(run, k);
  const chill = (c.enemy.chill ?? 0) > 0;
  const bonus = c.reels.map((r, i) => (tb[`slot${i}`] ? 2 * x.tal('heavyDie') : 0) + (r.locked ? x.tal('magnetism') : 0));
  return {
    fireX2: !!tb.fireX2,
    boltHits: (tb.boltHit ?? 0) + (tier('storm') >= 2 ? 1 : 0),
    boltAdd: chill ? 3 * x.tal('supercond') : 0,
    boltMul: chill && tier('storm') >= 3 ? 1.5 : 1,
    boltChill: tier('storm') >= 1 ? 1 : 0,
    comboBonus: tb.combo ?? 0,
    skullPct: tb.knell ? 15 : undefined,
    gemBase: (x.tal('caratCut') ? 0.35 : SYMBOL_BASE.gem) + (tier('gold') >= 2 ? 0.1 : 0),
    flameAdd: tier('fire') >= 1 ? 2 : 0,
    poisonAdd: tier('poison') >= 1 ? 1 : 0,
    noBombSelf: tier('fire') >= 2,
    trueMul: (1 + 0.25 * x.tal('heatwave')) * (tier('fire') >= 3 ? 1.5 : 1),
    trueAdd: x.node('K6') ? 2 : 0,
    barrageHits: tier('blade') >= 2 ? 1 : 0,
    firstDaggerX2: x.tal('assassinate') > 0 && !c.cb.daggerChain,
    doubleStab: x.tal('doubleStab') > 0,
    vortexAdd: 0.5 * x.tal('virulence'),
    fourLeaf: x.tal('fourLeaf'),
    riskRoll: x.tal('riskRoll'),
    nearMiss: x.tal('nearMiss') > 0,
    goldRush: x.tal('goldRush'),
    prism: x.tal('prismSight') > 0,
    blankBlock: x.node('S6') ? 2 : 0,
    extraMultPerSym: tb.crownRain ? 0.25 : 0,
    heartAdd: x.node('K5') ? 1 : 0,
    bonus: bonus.some((v) => v > 0) ? bonus : undefined,
  };
}

function fire(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (c.fired || c.pendingTarget) invalid();
  const syms = c.reels.map((_, i) => visibleSym(c, i));
  const res = resolvePayline(syms, {
    relics: effectiveRelics(run.relics), edge: c.edge, power: c.power, symLevels: run.symLevels, enemyMaxHp: c.enemy.maxHp, pmult: playerMult(run, c),
    mods: payMods(x, c),
  });
  // Talente/Lizenz rund um Status
  const k4 = x.node('K4') ? 1 : 0;
  if (res.poison > 0) res.poison += k4;
  if (res.bleed > 0) res.bleed += k4;
  const barrage = res.hits.filter((h) => h.src === 'barrage').reduce((n, h) => n + h.count, 0);
  if (barrage > 0 && x.tal('jagged')) res.bleed += barrage * x.tal('jagged');
  const allHits = res.hits.reduce((n, h) => n + h.count, 0);
  if (x.tal('snakebite') && allHits > 0) {
    const cnt = (c.cb.snake ?? 0) + allHits;
    res.poison += Math.floor(cnt / 3) * 2 * x.tal('snakebite');
    c.cb.snake = cnt % 3;
  }
  if (x.tal('chainBolt')) {
    for (const h of res.hits) {
      if (h.src !== 'bolt') continue;
      let extra = 0;
      for (let k = 0; k < h.count; k++) if (x.rnd() < 0.25 * x.tal('chainBolt')) extra++;
      h.count += extra;
    }
  }
  if (res.flameChain && x.tal('pyromania')) res.respins += x.tal('pyromania');
  if (res.bleed > 0 && setTier(run, 'blade') >= 3) res.edge += Math.ceil(res.bleed / 3);
  // statuses first so this fire's daggers already profit from fresh Bleed
  c.enemy.poison = safe(Math.round((c.enemy.poison + res.poison) * res.statusMult));
  c.enemy.bleed = safe(Math.round((c.enemy.bleed + res.bleed) * res.statusMult));
  if (res.chill > 0) {
    c.enemy.chill = (c.enemy.chill ?? 0) + res.chill;
    x.emit({ kind: 'popup', text: `+${res.chill} FROST`, tone: 'block', target: 'enemy' });
  }
  const hits = res.hits.map((h) => ({ ...h, dmg: safe(h.dmg + c.enemy.bleed) }));
  let critBoost = res.crits > 0 && x.node('K2') ? 1.15 : 1;
  if (res.maxChain >= 5 && x.node('K7')) {
    critBoost *= 2;
    x.emit({ kind: 'popup', text: 'DOPPELSCHLAG!', tone: 'crit', target: 'center', big: true });
  }
  if (critBoost !== 1) for (const h of hits) h.dmg = safe(Math.round(h.dmg * critBoost));
  // ---- ring rail: left-to-right on the damage pool of this fire
  const hitCount = hits.reduce((n, h) => n + h.count, 0) + (res.trueDmg > 0 ? 1 : 0);
  let trueDmg = safe(Math.round(res.trueDmg * critBoost));
  const base = safe(hits.reduce((n, h) => n + h.dmg * h.count, 0) + trueDmg);
  let ringBonus = 0;
  let rr0 = 0;
  let cascade = 0;
  let ringFactor = 1;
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
      focus: x.tal('focusSlot') ? Math.floor((run.rings.length - 1) / 2) : undefined,
      leftBoost: 0.2 * x.tal('ringmaster'),
      resonance: x.tal('resonance') > 0,
    }, base, hitCount);
    if (rr.selfHeal > 0) heal(x, rr.selfHeal);
    rr.triggers.forEach((t, k) => x.emit({ kind: 'ring', ring: t.index, text: t.text, delay: k * 200 }));
    run.stats.ringsTriggered += rr.triggers.length;
    cascade = Math.min(8, rr.triggers.length) * 200;
    ringFactor = rr.factor;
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
  if (x.tal('iceShards') && (c.enemy.chill ?? 0) >= 6 && !c.tb.shards) {
    c.tb.shards = 1;
    const d = dealToEnemy(x, safe(Math.round(15 * playerMult(run, c))), 1);
    total = safe(total + d);
    x.emit({ kind: 'popup', text: `EISSPLITTER -${fmt(d)}`, tone: 'block', target: 'enemy' });
  }
  if (x.has('eternalWinter') && (c.enemy.chill ?? 0) >= 9 && c.enemy.hp > 0 && c.enemy.hp < c.enemy.maxHp * 0.2) {
    total = safe(total + c.enemy.hp);
    c.enemy.hp = 0;
    x.emit({ kind: 'popup', text: 'EWIGER WINTER: HINGERICHTET!', tone: 'block', target: 'center', big: true });
  }
  // Selbstschaden (Bomben, Dornig)
  let bombSelf = res.selfDmg;
  if (bombSelf > 0 && x.tal('dudGuard')) {
    let saved = 0;
    for (let k = 0; k < bombSelf; k++) if (x.rnd() < 0.5) saved++;
    bombSelf -= saved;
  }
  let selfDmg = bombSelf + blightStacks(run, 'thorny');
  if (selfDmg > 0 && x.node('S1')) selfDmg = Math.max(1, selfDmg - 1);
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
  if (res.heal) run.counters.symHeal = (run.counters.symHeal ?? 0) + heal(x, res.heal);
  c.respins += res.respins;
  c.nudges += res.nudges;
  c.bonusCap += res.bonusCapAdd;
  // Zähler für Evolutionen, XP und Talente
  const cn = run.counters;
  c.tb.bombs = (c.tb.bombs ?? 0) + res.bombs;
  c.cb.bombChains = (c.cb.bombChains ?? 0) + res.bombChains;
  if (res.daggerChain) c.cb.daggerChain = 1;
  if (res.maxChain >= 4) c.cb.xp = (c.cb.xp ?? 0) + 5;
  cn.jackpots = (cn.jackpots ?? 0) + res.jackpots;
  cn.maxEdge = Math.max(cn.maxEdge ?? 0, c.edge, res.edgeConsumed);
  cn.maxPoison = Math.max(cn.maxPoison ?? 0, c.enemy.poison);
  cn.maxPower = Math.max(cn.maxPower ?? 0, c.power);
  cn.maxBombChains = Math.max(cn.maxBombChains ?? 0, c.cb.bombChains);
  if (c.tb.redBet && res.maxChain >= 3) {
    c.tb.redBet = 0;
    gainGold(x, 20);
    x.emit({ kind: 'popup', text: 'ROT GEWINNT! +20 G', tone: 'gold', target: 'center', big: true });
  }
  if (res.mult * ringFactor > 10 && x.tal('overload')) heal(x, 5);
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
    chargeUlt(x, ULT_GAIN.crit);
    if (x.tal('luckyStreak')) c.cb.nextNudge = (c.cb.nextNudge ?? 0) + x.tal('luckyStreak');
    if (x.node('M5') && !c.tb.m5) {
      c.tb.m5 = 1;
      c.nudges++;
    }
    if (x.tal('stardust')) {
      cn.critBursts = (cn.critBursts ?? 0) + 1;
      if (cn.critBursts % 2 === 0) {
        run.permMult = safe(run.permMult * (1 + 0.05 * x.tal('stardust')));
        x.emit({ kind: 'popup', text: 'STERNENSTAUB', tone: 'mult', target: 'player' });
      }
    }
  }
  if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', rr0 > 0 ? 'Blutpakt' : 'Eigene Explosion');
  c.log.unshift(`${syms.join(' ')} → ${fmt(total)} Schaden`);
  c.log.length = Math.min(c.log.length, 6);
  c.reels.forEach((r, i) => {
    r.forced = null;
    delete c.tb[`slot${i}`];
  });
  if (checkEnemyDeath(x)) return;
  if (res.crits > 0 && c.bonusFires < c.bonusCap) {
    c.bonusFires++;
    spinReels(x, c, false);
  } else {
    c.fired = true;
  }
}

/** Gratis-Auslösung durch eine Ult: verbraucht nicht die normale Auslösung des Zuges. */
function freeFire(x: Ctx) {
  const c = x.run.combat!;
  const wasFired = c.fired;
  const pending = c.pendingTarget;
  c.fired = false;
  c.pendingTarget = undefined;
  fire(x);
  const run = x.s.run;
  if (!run || run.screen !== 'combat' || !run.combat) return;
  run.combat.pendingTarget = pending;
  if (wasFired) run.combat.fired = true;
}

function chargeUlt(x: Ctx, v: number) {
  const c = x.run.combat;
  if (!c) return;
  const before = c.ultCharge;
  c.ultCharge = Math.min(ULT_MAX, c.ultCharge + v);
  if (before < ULT_MAX && c.ultCharge >= ULT_MAX) x.emit({ kind: 'popup', text: 'ULTIMATIVE BEREIT!', tone: 'crit', target: 'player', big: true });
}

function checkEnemyDeath(x: Ctx): boolean {
  const run = x.run;
  const c = run.combat;
  if (!c || c.enemy.hp > 0) return false;
  c.enemy.hp = 0;
  const kind = c.enemy.kind;
  run.stats.enemiesKilled++;
  if (kind === 'boss') run.stats.bossesKilled++;
  x.emit({ kind: 'shake', big: true });
  x.emit({ kind: 'popup', text: 'K.O.!', tone: 'crit', target: 'enemy', big: true });
  if (x.tal('bloodFountain') && c.enemy.bleed > 0) heal(x, Math.ceil(c.enemy.bleed / 2));
  let g = kind === 'boss' ? 60 + run.floor * 2 : kind === 'elite' ? 30 + run.floor * 2 : 12 + run.floor * 2 + x.int(6);
  g = Math.round(g * Math.max(0.2, 1 - 0.2 * blightStacks(run, 'greedy')));
  g += (x.node('T4') ? 2 : 0) + (kind === 'elite' && x.node('S2') ? 10 : 0) + (setTier(run, 'gold') >= 1 ? 5 : 0);
  const glass = run.rings.findIndex((r) => r.key === 'glass');
  const focus = x.tal('focusSlot') ? Math.floor((run.rings.length - 1) / 2) : -1;
  if (glass >= 0 && glass !== focus && x.rnd() < 0.15) {
    run.rings.splice(glass, 1);
    x.emit({ kind: 'popup', text: 'GLASKANONE ZERBROCHEN!', tone: 'hurt', target: 'center', big: true });
  } else if (glass >= 0) run.counters.glassWins = (run.counters.glassWins ?? 0) + 1;
  const freePack: PackKind = kind === 'boss' ? 'relic' : kind === 'elite' ? 'mythic' : x.rnd() < 0.5 ? 'dice' : 'reel';
  run.reward = { gold: g, freePack };
  growRings(x, 'bountyRing', 0.1);
  if (kind === 'boss') growRings(x, 'eternity', 0.5);
  // Ult-Ladung mitnehmen, Kraft für den Galaxien-Atlas merken
  run.ultBank = Math.min(ULT_MAX, c.ultCharge + ULT_GAIN.kill);
  run.counters.lastPower = c.power;
  gainXp(x, xpForKill(run.floor, kind) + (c.cb.xp ?? 0), kind === 'elite' && x.tal('impostor') ? 1 : 0);
  run.screen = 'reward';
  checkEvolutions(x);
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
  if (x.tal('spikedArmor') && c.playerBlock > 0) {
    const d = dealToEnemy(x, Math.round(c.playerBlock * 0.3 * x.tal('spikedArmor')), 0);
    if (d > 0) x.emit({ kind: 'popup', text: `STACHELN -${fmt(d)}`, tone: 'dmg', target: 'enemy' });
    if (checkEnemyDeath(x)) return;
  }
  if (x.tal('afterburn') && c.tb.bombs) {
    const d = dealToEnemy(x, safe(Math.round(2 * x.tal('afterburn') * c.tb.bombs * playerMult(run, c))), 1);
    x.emit({ kind: 'popup', text: `NACHBRENNER -${fmt(d)}`, tone: 'dmg', target: 'enemy' });
    if (checkEnemyDeath(x)) return;
  }
  if (e.poison > 0) {
    const ticks = (x.has('catalyst') ? 2 : 1) * (x.has('basiliskHeart') ? 1.5 : 1) * (e.kind === 'boss' && setTier(run, 'poison') >= 2 ? 2 : 1);
    const dmg = safe(Math.round(e.poison * ticks));
    e.hp = safe(e.hp - dmg);
    run.stats.damageDealt = safe(run.stats.damageDealt + dmg);
    x.emit({ kind: 'popup', text: `-${fmt(dmg)} GIFT`, tone: 'poison', target: 'enemy' });
    if (!x.has('basiliskHeart')) e.poison = Math.max(0, e.poison - 1);
    if (checkEnemyDeath(x)) return;
  }
  if (e.bleed > 0 && !x.has('hemorrhage')) e.bleed--;
  const chill = e.chill ?? 0;
  e.block = 0;
  const regen = blightStacks(run, 'regen');
  if (regen > 0) e.hp = Math.min(e.maxHp, safe(e.hp + Math.round(e.maxHp * 0.03 * regen)));
  const frozen = (e.frozen ?? 0) > 0;
  const intent: Intent = frozen ? { type: 'block', v: 0 } : e.intents[e.intentIdx];
  if (frozen) {
    e.frozen = (e.frozen ?? 1) - 1;
    x.emit({ kind: 'popup', text: 'EINGEFROREN!', tone: 'block', target: 'enemy', big: true });
  }
  const player = { hp: run.hp, block: c.playerBlock };
  const attack = (v: number, hits: number) => {
    let per = Math.round(intentDamage(e, v, run.ascension) * Math.max(0.4, 1 - 0.1 * chill) * (e.poison >= 15 && setTier(run, 'poison') >= 3 ? 0.75 : 1));
    if (x.tal('bribe') && !c.cb.bribed && per * hits >= 10 && run.gold >= 20) {
      c.cb.bribed = 1;
      run.gold -= 20;
      per = Math.ceil(per / 2);
      x.emit({ kind: 'popup', text: 'BESTOCHEN! −20 G', tone: 'gold', target: 'player' });
    }
    e.charged = false;
    const blockBefore = player.block;
    const total = applyHit(player, per, 0, hits);
    const blocked = Math.min(blockBefore, per * hits);
    if (blocked > 0 && x.tal('shieldBash')) c.power += x.tal('shieldBash');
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
      if (intent.v > 0) e.block += blockAmt(intent.v);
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
  if (chill > 0 && !x.has('glacier') && !(x.tal('permafrost') && c.turn % 2 === 1)) e.chill = chill - 1;
  if (checkEnemyDeath(x)) return;
  if (!frozen) e.intentIdx = (e.intentIdx + 1) % e.intents.length;
  if (run.hp <= 0 && !tryPhoenix(x)) return finishRun(x, 'death', e.name);
  startPlayerTurn(x);
}

function goTo(x: Ctx, screen: Run['screen']) {
  const run = x.run;
  if (screen === 'shop') {
    run.shop = makeShop(x);
    if (setTier(run, 'gold') >= 3) {
      const i = Math.min(30, Math.floor(run.gold * 0.1));
      if (i > 0) {
        gainGold(x, i);
        x.emit({ kind: 'popup', text: `LADENZINS +${i} G`, tone: 'gold', target: 'center' });
      }
    }
  }
  run.screen = screen;
  checkEvolutions(x);
}

function collectReward(x: Ctx) {
  const run = x.run;
  if (run.screen !== 'reward' || !run.reward) invalid();
  gainGold(x, run.reward.gold);
  if (x.tal('compound')) {
    const i = Math.min(30, Math.floor(run.gold * 0.05 * x.tal('compound')));
    if (i > 0) {
      gainGold(x, i);
      x.emit({ kind: 'popup', text: `ZINSESZINS +${i} G`, tone: 'gold', target: 'center' });
    }
  }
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
    if (wasBoss && x.node('S7')) run.flags.devilPact = true;
    if (run.pack && run.pack.options.length > 0) return;
  }
  goTo(x, next);
}

function finishRun(x: Ctx, result: RunSummary['result'], killedBy: string | null) {
  const s = x.s;
  const run = x.run;
  if (result === 'death') run.hp = Math.max(0, run.hp);
  const score = computeScore(run);
  const ms = masteryOf(s.meta, run.archetype);
  const shards = Math.floor(shardsFor(score, run.ascension, result) * (1 + (x.node('S4') ? 0.1 : 0) + (ms.lv >= 5 ? 0.05 : 0)));
  const mxp = Math.floor(score / 3);
  const nxp = ms.xp + mxp;
  s.meta.heroMastery[run.archetype] = { ...ms, xp: nxp, lv: masteryLevel(nxp) };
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
    archetype: run.archetype, ascension: run.ascension, killedBy, endless: run.endless, masteryXp: mxp,
  };
  run.levelUp = null;
  run.combat = null;
  run.pending = null;
  run.pack = null;
  run.screen = result === 'death' ? 'gameover' : 'victory';
}

// ================================================================ shop, forge & packs

const BASE_PRICES: Record<ShopItem['id'], number> = {
  dicePack: 35, reelPack: 30, relicPack: 75, ringPack: 60, upgradeDie: 45, removeSymbol: 35, heal: 25, newDie: 90,
  ringSlot: 80, pedestal1: 0, pedestal2: 0, cleanse: 40,
};

export function shopRerollPrice(run: Run) {
  return Math.round(10 * (1 + 0.03 * Math.min(run.floor, 60)) * (1 + 0.5 * (run.counters.shopRerolled ?? 0)));
}

function sellValue(x: Ctx, key: string) {
  return x.node('T5') ? Math.floor(RING_PRICE[RINGS[key].rarity] * 0.75) : ringSellValue(key);
}

function makeShop(x: Ctx): ShopItem[] {
  const run = x.run;
  const m = (1 + 0.03 * Math.min(run.floor, 60)) * ascensionMods(run.ascension).priceMul * (1 + 0.15 * blightStacks(run, 'inflation'));
  const ids: ShopItem['id'][] = ['dicePack', 'reelPack', 'relicPack', 'ringPack', 'upgradeDie', 'removeSymbol', 'heal'];
  if (run.dice.length < 4) ids.push('newDie');
  if (run.ringSlots < MAX_RING_SLOTS) ids.push('ringSlot');
  if (x.node('S3') && run.blights.length > 0) ids.push('cleanse');
  const smith = x.tal('smithing') ? 0.8 : 1;
  const items: ShopItem[] = ids.map((id) => ({
    id,
    price: id === 'cleanse' ? 40 : Math.round(BASE_PRICES[id] * m * (id === 'ringSlot' ? 1 + 0.6 * (run.ringSlots - 4) : 1) * (id === 'ringPack' ? smith : 1)),
    sold: false,
  }));
  // ring pedestal: two rings for direct sale
  const owned = new Set(run.rings.map((r) => r.key));
  const picks: string[] = [];
  for (let i = 0; i < 2; i++) {
    const k = pickRing(x, [...owned, ...picks]);
    if (k) picks.push(k);
  }
  picks.forEach((k, i) => items.push({ id: i === 0 ? 'pedestal1' : 'pedestal2', ring: k, price: Math.round(RING_PRICE[RINGS[k].rarity] * m * smith), sold: false }));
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
    case 'cleanse': {
      if (run.blights.length === 0) invalid();
      charge(x, id);
      const b = run.blights.splice(x.int(run.blights.length), 1)[0];
      x.emit({ kind: 'popup', text: `FLUCH ENTFERNT: ${BLIGHTS[b].name.toUpperCase()}`, tone: 'heal', target: 'center', big: true });
      return;
    }
  }
}

const fc = (kind: Face['kind'], v: number): Face => ({ kind, v });

function pickRelic(x: Ctx, pool: string[], minRarity: number): string | null {
  const tier = x.s.meta.packTier;
  const t = 1 + 0.15 * x.tal('treasure');
  const weights = [55, 30 * t, tier >= 1 || minRarity >= 2 ? 12 * t : 0, tier >= 2 || minRarity >= 2 ? 4 * t : 0];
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
    let pool = Object.keys(RELICS).filter((k) => !owned.has(k) && !RELICS[k].evo && !evolvedFrom(run, k));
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
  if (run.flags.devilPact) {
    // Teufelspakt: ein zweites Relikt aus derselben Truhe, kostet einen Fluch
    run.flags.devilPact = false;
    run.flags.devilSecond = true;
    run.pack.options.splice(index, 1);
    if (run.pack.options.length > 0) return;
  } else if (run.flags.devilSecond) {
    const b = x.pick(Object.keys(BLIGHTS));
    run.blights.push(b);
    x.emit({ kind: 'popup', text: `PAKT: FLUCH ${BLIGHTS[b].name.toUpperCase()}`, tone: 'hurt', target: 'center', big: true });
  }
  finishPack(x);
}

function finishPack(x: Ctx) {
  const run = x.run;
  run.flags.devilPact = false;
  run.flags.devilSecond = false;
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
  const t = 1 + 0.15 * x.tal('treasure');
  const weights = [55, 30 * t, (tier >= 1 ? 12 : 4) * t, (tier >= 2 ? 4 : 1) * t];
  const avail = Object.keys(RINGS).filter((k) => !exclude.includes(k) && !RINGS[k].evo && !evolvedFrom(x.run, k));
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
  if (i < 0) {
    if (!x.node('S8') || run.flags.secondLife) return false;
    run.flags.secondLife = true;
    run.hp = 1;
    x.emit({ kind: 'popup', text: 'ZWEITES LEBEN!', tone: 'heal', target: 'center', big: true });
    return true;
  }
  run.rings.splice(i, 1);
  run.hp = Math.ceil(run.maxHp * 0.5);
  x.emit({ kind: 'popup', text: 'PHÖNIX-WIEDERGEBURT!', tone: 'heal', target: 'center', big: true });
  x.emit({ kind: 'shake', big: true });
  return true;
}

// ================================================================ skills, ults, talents, evolutions

/** Diese Fähigkeiten verändern Walzen/Nachdrehs und sind nach der Auslösung sinnlos. */
const SKILL_NEEDS_UNFIRED = new Set<ArchetypeId>(['highroller', 'bellringer', 'locksmith', 'seer', 'bomber']);
const ULT_NEEDS_UNFIRED = new Set<ArchetypeId>(['rogue', 'highroller', 'astronomer', 'jeweler', 'seer', 'locksmith']);

/** Prüft, ob der Skill gerade einsetzbar ist (für Engine und UI). */
export function skillUsable(run: Run): boolean {
  const c = run.combat;
  if (!c || run.screen !== 'combat' || c.pendingTarget || c.skillCd > 0) return false;
  const sk = SKILLS[run.archetype];
  if ((sk.goldCost ?? 0) > run.gold || (sk.hpCost ?? 0) >= run.hp) return false;
  if (SKILL_NEEDS_UNFIRED.has(run.archetype) && c.fired) return false;
  switch (run.archetype) {
    case 'rogue':
      return c.dice.some((d) => !d.used);
    case 'jeweler':
      return c.reels.some((_, i) => visibleSym(c, i) !== 'blank');
    case 'alchemist':
      return c.playerBlock > 0;
    case 'astronomer':
      return !!c.lastDie;
    case 'necro':
      return c.enemy.poison + c.enemy.bleed >= 4;
    case 'bomber':
      return c.reels.some((r) => !r.locked && !r.forced);
    default:
      return true;
  }
}

export function ultUsable(run: Run): boolean {
  const c = run.combat;
  if (!c || run.screen !== 'combat' || c.pendingTarget || c.ultCharge < ULT_MAX || c.ultUsedThisTurn) return false;
  return !(ULT_NEEDS_UNFIRED.has(run.archetype) && c.fired);
}

function useSkill(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (!skillUsable(run)) invalid();
  const sk = SKILLS[run.archetype];
  if (sk.target !== 'none') {
    c.pendingTarget = sk.target;
    return;
  }
  runSkill(x, -1);
}

function paySkill(x: Ctx) {
  const run = x.run;
  const c = run.combat!;
  const sk = SKILLS[run.archetype];
  if (sk.goldCost) run.gold -= sk.goldCost;
  if (sk.hpCost) {
    run.hp -= sk.hpCost;
    x.emit({ kind: 'popup', text: `-${sk.hpCost} LP`, tone: 'hurt', target: 'player' });
  }
  c.skillCd = skillCooldown(x.s.meta, run);
  c.pendingTarget = undefined;
  c.targetReel = undefined;
  x.emit({ kind: 'popup', text: sk.name.toUpperCase(), tone: 'info', target: 'player', big: true });
}

function runSkill(x: Ctx, idx: number) {
  const run = x.run;
  const c = run.combat!;
  const e = c.enemy;
  switch (run.archetype) {
    case 'rogue': {
      const d = c.dice[idx];
      const die = d && !d.used ? run.dice.find((dd) => dd.id === d.dieId) : null;
      if (!d || !die) invalid();
      d.face = { ...die.faces.reduce((b, f0) => (faceScore(f0) > faceScore(b) ? f0 : b)) };
      break;
    }
    case 'assassin':
      c.edge += 3;
      e.bleed = safe(e.bleed * 2);
      break;
    case 'highroller':
      c.respins += 2;
      c.tb.redBet = 1;
      break;
    case 'alchemist': {
      const p = Math.round(c.playerBlock * 0.5) + (x.node('K4') ? 1 : 0);
      e.poison = safe(e.poison + p);
      c.playerBlock = 0;
      x.emit({ kind: 'popup', text: `+${fmt(p)} GIFT`, tone: 'poison', target: 'enemy' });
      break;
    }
    case 'paladin':
      c.playerBlock = safe(c.playerBlock * 2);
      c.tb.keepBlock = 1;
      break;
    case 'pyro':
      c.tb.fireX2 = 1;
      break;
    case 'stormcaller':
      e.chill = (e.chill ?? 0) + 2;
      c.tb.boltHit = (c.tb.boltHit ?? 0) + 1;
      break;
    case 'astronomer':
      paySkill(x);
      applyFace(x, c.lastDie!, -1);
      return;
    case 'jeweler': {
      const sym = c.reels[idx] ? visibleSym(c, idx) : 'blank';
      if (sym === 'blank') invalid();
      run.symLevels[sym] = (run.symLevels[sym] ?? 0) + 1;
      x.emit({ kind: 'popup', text: `${SYMBOLS[sym].name.toUpperCase()} ST ${run.symLevels[sym]}!`, tone: 'crit', target: 'center' });
      break;
    }
    case 'bellringer':
      c.reels.forEach((r, i) => {
        if (r.locked || r.forced) return;
        const len = c.strips[i].length;
        r.pos = (r.pos + (x.rnd() < 0.5 ? -1 : 1) + len) % len;
      });
      c.respins++;
      c.spinKey++;
      break;
    case 'locksmith':
      if (!c.reels[idx]) invalid();
      c.pendingTarget = 'symbol';
      c.targetReel = idx;
      return;
    case 'necro': {
      let need = 4;
      const fromP = Math.min(e.poison, need);
      e.poison -= fromP;
      need -= fromP;
      e.bleed -= Math.min(e.bleed, need);
      const d = dealToEnemy(x, Math.max(1, Math.round(e.hp * 0.2)), 1);
      x.emit({ kind: 'popup', text: `SEELENERNTE -${fmt(d)}`, tone: 'dmg', target: 'enemy', big: true });
      break;
    }
    case 'bomber': {
      const free = c.reels.map((r, i) => ({ r, i })).filter(({ r }) => !r.locked && !r.forced);
      const { r } = x.pick(free);
      r.forced = 'bomb';
      break;
    }
    case 'seer':
      c.foresight = [0, 1].map(() => c.strips.map((st) => x.int(st.length)));
      c.edge += 2;
      break;
  }
  paySkill(x);
  checkEnemyDeath(x);
}

function targetSkill(x: Ctx, index: number) {
  const run = x.run;
  const c = combat(x);
  const t = c.pendingTarget;
  if (!t) invalid();
  if (index < 0) {
    c.pendingTarget = undefined;
    c.targetReel = undefined;
    return;
  }
  if (t === 'die' || t === 'reel') return runSkill(x, index);
  const ri = c.targetReel ?? -1;
  const strip = c.strips[ri];
  if (!strip || index >= strip.length) invalid();
  const r = c.reels[ri];
  if (t === 'symbol') {
    r.forced = null;
    r.pos = index;
    c.spinKey++;
    paySkill(x);
    return;
  }
  // Vorsehung: Walze für Walze ein Symbol wählen
  r.forced = strip[index];
  c.targetReel = ri + 1;
  if (c.targetReel >= c.reels.length) {
    c.pendingTarget = undefined;
    c.targetReel = undefined;
  }
  void run;
}

function useUlt(x: Ctx) {
  const run = x.run;
  const c = combat(x);
  if (!ultUsable(run)) invalid();
  const e = c.enemy;
  c.ultCharge = 0;
  c.ultUsedThisTurn = true;
  x.emit({ kind: 'popup', text: ULT_NAME[run.archetype], tone: 'crit', target: 'center', big: true });
  x.emit({ kind: 'shake', big: true });
  const pm = playerMult(run, c);
  switch (run.archetype) {
    case 'rogue': {
      const sym = c.dice.map((d) => FACE_INFO[d.face.kind].slot).find((y) => y) ?? 'dagger';
      c.reels.forEach((r) => (r.forced = sym));
      break;
    }
    case 'assassin': {
      c.edge += 5;
      const base = SYMBOL_BASE.dagger + (x.has('whetstone') ? 1 : 0) + c.power;
      const hits = 3 + Math.floor(c.edge / 2);
      const d = dealToEnemy(x, safe(Math.round(base * pm)) + e.bleed, x.has('serrated') ? 1 : 0.5, hits);
      if (!x.has('infinityEdge')) c.edge = 0;
      x.emit({ kind: 'popup', text: `${hits} SCHNITTE -${fmt(d)}`, tone: 'dmg', target: 'enemy', big: true });
      break;
    }
    case 'highroller':
      c.reels.forEach((r, i) => {
        const y = visibleSym(c, i);
        if (y === 'coin' || y === 'tiara') r.forced = 'seven';
      });
      break;
    case 'alchemist': {
      e.poison = safe(e.poison * 2);
      e.bleed = safe(e.bleed * 2);
      heal(x, Math.round((e.poison + e.bleed) * 0.5));
      break;
    }
    case 'paladin': {
      const d = dealToEnemy(x, safe(c.playerBlock * 2), 1);
      x.emit({ kind: 'popup', text: `URTEIL -${fmt(d)}`, tone: 'dmg', target: 'enemy', big: true });
      heal(x, Math.ceil(run.maxHp * 0.15));
      break;
    }
    case 'pyro':
      run.reels.forEach((r) => r.strip.push('flame'));
      c.strips.forEach((st) => st.push('flame'));
      return freeFire(x);
    case 'stormcaller':
      e.frozen = 1;
      c.tb.zero = 1;
      break;
    case 'astronomer':
      c.power *= 2;
      c.reels.forEach((r, i) => {
        if (visibleSym(c, i) === 'star') r.forced = 'gem';
      });
      break;
    case 'jeweler':
      c.tb.crownRain = 1;
      break;
    case 'bellringer':
      c.tb.combo = 1;
      freeFire(x);
      if (x.s.run?.screen === 'combat') freeFire(x);
      return;
    case 'locksmith':
      c.locks += 3;
      c.nudges += 3;
      c.tb.lockMul = 1;
      break;
    case 'necro':
      c.tb.knell = 1;
      break;
    case 'bomber': {
      const n = c.strips.reduce((k, st) => k + st.filter((y) => y === 'bomb').length, 0);
      const per = (x.has('starBomb') ? 15 : SYMBOL_BASE.bomb + (x.has('fuse') ? 3 : 0)) * (1 + 0.5 * (run.symLevels.bomb ?? 0));
      const d = dealToEnemy(x, safe(Math.round(n * per * pm)), 1);
      x.emit({ kind: 'popup', text: `${n} BOMBEN -${fmt(d)}`, tone: 'dmg', target: 'enemy', big: true });
      break;
    }
    case 'seer':
      c.pendingTarget = 'providence';
      c.targetReel = 0;
      break;
  }
  checkEnemyDeath(x);
}

const ULT_NAME: Record<ArchetypeId, string> = {
  rogue: 'FALSCHSPIELER-TRICK!', assassin: 'TAUSEND SCHNITTE!', highroller: 'HAUSBANK GESPRENGT!', alchemist: 'TRANSMUTATION!',
  paladin: 'GÖTTLICHES URTEIL!', pyro: 'INFERNO-WALZE!', stormcaller: 'ABSOLUTER NULLPUNKT!', astronomer: 'SUPERNOVA-KOLLAPS!',
  jeweler: 'KRONJUWELEN-REGEN!', bellringer: 'GROSSES GELÄUT!', locksmith: 'TRESORKNACKER!', necro: 'TODESGLOCKE!',
  bomber: 'KETTENREAKTION!', seer: 'VORSEHUNG!',
};

function tagCount(run: Run, tag: TalentTag) {
  return run.relics.filter((r) => RELIC_TAGS[r]?.includes(tag as never)).length + run.rings.filter((r) => RING_TAGS[r.key]?.includes(tag as never)).length;
}

/** 1 aus 3: zwei nach Build-Tags gewichtete Talente + eines rein zufällig. */
export function makeDraft(run: Run, rnd: () => number): string[] {
  const avail = Object.values(TALENTS).filter((t) => (run.talents[t.id] ?? 0) < t.maxRank);
  const tagRanks: Partial<Record<TalentTag, number>> = {};
  for (const [id, r] of Object.entries(run.talents)) {
    const t = TALENTS[id];
    if (t) tagRanks[t.tag] = (tagRanks[t.tag] ?? 0) + r;
  }
  const weight = (id: string) => {
    const t = TALENTS[id];
    return 1 + 2 * (tagRanks[t.tag] ?? 0) + tagCount(run, t.tag);
  };
  const picked: string[] = [];
  for (let k = 0; k < 2; k++) {
    const pool = avail.filter((t) => !picked.includes(t.id));
    if (!pool.length) break;
    const total = pool.reduce((n, t) => n + weight(t.id), 0);
    let r = rnd() * total;
    let choice = pool[pool.length - 1].id;
    for (const t of pool) {
      r -= weight(t.id);
      if (r <= 0) {
        choice = t.id;
        break;
      }
    }
    picked.push(choice);
  }
  const rest = avail.filter((t) => !picked.includes(t.id));
  if (rest.length) picked.push(rest[Math.floor(rnd() * rest.length)].id);
  return picked;
}

function gainXp(x: Ctx, amount: number, extraDrafts: number) {
  const run = x.run;
  run.xp += amount;
  let ups = extraDrafts;
  while (run.xp >= run.xpToNext) {
    run.xp -= run.xpToNext;
    run.lv++;
    run.xpToNext = xpToNext(run.lv);
    ups++;
    x.emit({ kind: 'popup', text: `STUFE ${run.lv}!`, tone: 'crit', target: 'player', big: true });
  }
  if (ups <= 0) return;
  const queue = (run.levelUp?.queue ?? 0) + ups;
  const options = run.levelUp?.options ?? makeDraft(run, () => x.rnd());
  run.levelUp = options.length ? { options, queue } : null;
}

function pickTalent(x: Ctx, index: number) {
  const run = x.run;
  const lu = run.levelUp;
  const id = lu?.options[index];
  if (!lu || !id || !TALENTS[id]) invalid();
  run.talents[id] = (run.talents[id] ?? 0) + 1;
  x.emit({ kind: 'popup', text: TALENTS[id].name.toUpperCase(), tone: 'crit', target: 'center', big: true });
  if (id === 'cleanReel') {
    const cands = run.reels.filter((r) => r.strip.includes('blank') && r.strip.length > 3);
    if (cands.length) {
      const r = x.pick(cands);
      r.strip.splice(r.strip.indexOf('blank'), 1);
    }
  }
  const queue = lu.queue - 1;
  const options = queue > 0 ? makeDraft(run, () => x.rnd()) : [];
  run.levelUp = queue > 0 && options.length ? { options, queue } : null;
  checkEvolutions(x);
}

function evolvedFrom(run: Run, key: string) {
  return run.evolutions.some((id) => {
    const ev = EVOLUTIONS.find((e) => e.id === id);
    return !!ev && (ev.reqRelics?.includes(key) || ev.reqRings?.includes(key));
  });
}

function adjacent(run: Run, a: string, b: string) {
  const i = run.rings.findIndex((r) => r.key === a);
  const j = run.rings.findIndex((r) => r.key === b);
  return i >= 0 && j >= 0 && Math.abs(i - j) === 1;
}

/** Bedingung einer Evolution erfüllt? (Besitz + Zusatzbedingung) */
export function evolutionReady(run: Run, id: string): boolean {
  const ev = EVOLUTIONS.find((e) => e.id === id);
  if (!ev || run.evolutions.includes(id)) return false;
  if (ev.reqRelics && !ev.reqRelics.every((r) => run.relics.includes(r))) return false;
  if (ev.reqRings && !ev.reqRings.every((k) => run.rings.some((r) => r.key === k))) return false;
  if (ev.reqSymbol && (run.symLevels[ev.reqSymbol.id as Sym] ?? 0) < ev.reqSymbol.minLv) return false;
  const cn = run.counters;
  switch (id) {
    case 'evStarBomb': return (cn.maxBombChains ?? 0) >= 3;
    case 'evSkyCutter': return (cn.maxEdge ?? 0) >= 25;
    case 'evAlloy': return run.floor >= 8 && adjacent(run, 'copperBand', 'ironLoop');
    case 'evBasilisk': return (cn.maxPoison ?? 0) >= 30;
    case 'evPlatinum': return (cn.jackpots ?? 0) >= 3;
    case 'evMirror': return adjacent(run, 'echo', 'mirrorRing');
    case 'evWinter': return (cn.frostTurns ?? 0) >= 3;
    case 'evChalice': return (cn.symHeal ?? 0) >= 50;
    case 'evAtlas': return (cn.maxPower ?? 0) >= 20;
    case 'evPerpetuum': return true;
    case 'evDiamond': return (cn.glassWins ?? 0) >= 5;
    case 'evSingularity': return run.reels.every((r) => !r.strip.includes('blank'));
    default: return false;
  }
}

function checkEvolutions(x: Ctx) {
  const run = x.s.run;
  if (!run || run.summary) return;
  for (const ev of EVOLUTIONS) {
    if (!evolutionReady(run, ev.id)) continue;
    run.relics = run.relics.filter((r) => !ev.reqRelics?.includes(r));
    let pos = -1;
    for (const k of ev.reqRings ?? []) {
      const i = run.rings.findIndex((r) => r.key === k);
      if (i < 0) continue;
      pos = pos < 0 ? i : Math.min(pos, i);
      run.rings.splice(i, 1);
    }
    if (ev.resultType === 'ring') run.rings.splice(pos < 0 ? run.rings.length : pos, 0, newRing(x, ev.resultId));
    else run.relics.push(ev.resultId);
    run.evolutions.push(ev.id);
    x.emit({ kind: 'popup', text: `EVOLUTION: ${ev.name.toUpperCase()}!`, tone: 'crit', target: 'center', big: true });
    x.emit({ kind: 'shake', big: true });
  }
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
    if (s.version === 3 && s.run) {
      // v3 → v4: Lauf behalten, neue Progressionsfelder ergänzen
      s.run = { ...freshProgress(), ...s.run };
      if (s.run.combat) s.run.combat = { skillCd: 0, ultCharge: 0, ultUsedThisTurn: false, tb: {}, cb: {}, lastDie: null, ...(s.run.combat as Partial<Combat>) } as Combat;
      s.version = SAVE_VERSION;
    }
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
