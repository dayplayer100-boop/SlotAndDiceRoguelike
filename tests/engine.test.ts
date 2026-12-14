import { describe, expect, it } from 'vitest';
import { FACE_INFO, RELICS, SYMBOLS } from '../src/game/data';
import {
  applyHit, comboMult, deserialize, endlessScaling, findChains, fuseDiceFaces, initialState, reduce, resolvePayline,
  serialize, shardsFor, type Action, type PaylineCtx,
} from '../src/game/engine';
import { fmt, fmtMult, safe } from '../src/game/format';
import type { GameState } from '../src/game/types';

const ctx: PaylineCtx = { relics: [], edge: 0, power: 0, symLevels: {}, enemyMaxHp: 100, pmult: 1 };

describe('content size', () => {
  it('has 25+ relics in 4 rarities, 15+ faces, 12+ symbols', () => {
    expect(Object.keys(RELICS).length).toBeGreaterThanOrEqual(25);
    expect(new Set(Object.values(RELICS).map((r) => r.rarity))).toEqual(new Set([0, 1, 2, 3]));
    expect(Object.keys(FACE_INFO).length).toBeGreaterThanOrEqual(15);
    expect(Object.keys(SYMBOLS).length).toBeGreaterThanOrEqual(12);
  });
});

describe('chains', () => {
  it('groups adjacent symbols and treats wilds as wild', () => {
    expect(findChains(['dagger', 'dagger', 'shield'])).toEqual([
      { sym: 'dagger', n: 2, wilds: 0, start: 0 },
      { sym: 'shield', n: 1, wilds: 0, start: 2 },
    ]);
    expect(findChains(['mult', 'coin', 'coin'])[0]).toMatchObject({ sym: 'coin', n: 3, wilds: 1 });
    expect(findChains(['dagger', 'blank', 'dagger']).map((c) => c.n)).toEqual([1, 1]);
    expect(findChains(['mult', 'mult', 'blank'])[0]).toMatchObject({ sym: 'mult', n: 2 });
  });

  it('combo multiplier escalates', () => {
    expect([1, 2, 3, 4, 5].map(comboMult)).toEqual([1, 1.25, 1.75, 2.25, 3]);
  });
});

describe('payline', () => {
  it('single dagger hits for base and builds edge', () => {
    const r = resolvePayline(['dagger', 'shield', 'coin'], ctx);
    expect(r.hits).toEqual([{ dmg: 3, pierce: 0, count: 1, src: 'dagger' }]);
    expect(r.edge).toBe(1);
    expect(r.block).toBe(3);
    expect(r.gold).toBe(2);
  });

  it('dagger barrage multi-hits, pierces and consumes edge', () => {
    const r = resolvePayline(['dagger', 'dagger', 'dagger'], { ...ctx, edge: 1 });
    expect(r.hits).toEqual([{ dmg: 5, pierce: 0.5, count: 5, src: 'barrage' }]);
    expect(r.edge).toBe(0);
    expect(r.edgeConsumed).toBe(4);
    expect(r.crits).toBe(1);
  });

  it('power is additive, gems and pmult are multiplicative', () => {
    const add = resolvePayline(['dagger', 'blank', 'blank'], { ...ctx, power: 2 });
    expect(add.hits[0].dmg).toBe(5);
    const gem = resolvePayline(['dagger', 'gem', 'gem'], { ...ctx, pmult: 2 });
    // gem chain n=2: 1 + 0.25*2*1.25 = 1.625 ; × pmult 2 = 3.25 → 3 * 3.25 = 9.75 → 10
    expect(gem.mult).toBeCloseTo(3.25);
    expect(gem.hits[0].dmg).toBe(10);
  });

  it('lucky seven jackpot multiplies, rigged machine lowers the threshold', () => {
    expect(resolvePayline(['seven', 'seven', 'seven'], ctx).mult).toBe(3);
    expect(resolvePayline(['seven', 'seven', 'blank'], ctx).mult).toBe(1);
    expect(resolvePayline(['seven', 'seven', 'blank'], { ...ctx, relics: ['jackpot'] }).mult).toBe(2);
  });

  it('skull scales with enemy max HP, flame is true damage', () => {
    const r = resolvePayline(['skull', 'blank', 'flame'], { ...ctx, enemyMaxHp: 1_000_000 });
    expect(r.trueDmg).toBe(40_000 + 3);
  });

  it('shield chain scales with combo multiplier, symbol levels add 50%', () => {
    expect(resolvePayline(['shield', 'shield', 'blank'], ctx).block).toBe(Math.round(3 * 2 * 1.25));
    expect(resolvePayline(['shield', 'blank', 'blank'], { ...ctx, symLevels: { shield: 2 } }).block).toBe(6);
  });

  it('relics modify results', () => {
    const r = resolvePayline(['dagger', 'dagger', 'blank'], { ...ctx, relics: ['serrated', 'whetstone'] });
    expect(r.hits[0].pierce).toBe(1);
    expect(r.hits[0].dmg).toBe(Math.ceil(4 * 1.25));
    expect(resolvePayline(['blank', 'blank', 'blank'], { ...ctx, relics: ['blackHole'] }).chains[0].sym).toBe('mult');
    expect(resolvePayline(['dagger', 'dagger', 'blank'], { ...ctx, edge: 5, relics: ['infinityEdge'] }).edge).toBe(7);
  });

  it('never produces NaN/Infinity for absurd multipliers', () => {
    const r = resolvePayline(['gem', 'gem', 'gem', 'gem', 'dagger'], { ...ctx, pmult: 1e299, enemyMaxHp: 1e299 });
    expect(Number.isFinite(r.hits[0].dmg)).toBe(true);
    expect(Number.isFinite(r.mult)).toBe(true);
  });
});

describe('numbers', () => {
  it('formats huge numbers compactly', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(12_500)).toBe('12.5K');
    expect(fmt(3_400_000)).toBe('3.4M');
    expect(fmt(1_200_000_000)).toBe('1.2B');
    expect(fmt(125_000_000_000_000)).toBe('125T');
    expect(fmt(1e40)).toBe('1.0e40');
    expect(fmt(Infinity)).toBe('∞');
    expect(fmtMult(1.5)).toBe('×1.5');
    expect(fmtMult(25_000)).toBe('×25K');
    expect(safe(Infinity)).toBe(1e300);
    expect(safe(NaN)).toBe(0);
  });

  it('applyHit aggregates many hits in O(1)', () => {
    const t = { hp: 1e12, block: 10 };
    expect(applyHit(t, 1000, 0.5, 1_000_000)).toBe(1e9 - 10);
    expect(t.block).toBe(0);
  });

  it('endless scaling is exponential', () => {
    expect(endlessScaling(0).hp).toBe(1);
    expect(endlessScaling(10).hp).toBeGreaterThan(600);
    expect(Number.isFinite(endlessScaling(2000).hp)).toBe(false); // engine clamps with safe()
  });
});

function play(s: GameState, ...as: Action[]) {
  return as.reduce(reduce, s);
}

/** Simple bot: fires, uses dice, picks first options, enters endless. */
function autoPlay(s: GameState, steps: number) {
  for (let i = 0; i < steps && s.run && !['gameover', 'victory'].includes(s.run.screen); i++) {
    const r = s.run;
    if (r.screen === 'combat') {
      const c = r.combat!;
      const idx = c.dice.findIndex((d) => !d.used);
      s = !c.fired ? reduce(s, { type: 'fire' }) : idx >= 0 ? reduce(s, { type: 'useDie', index: idx }) : reduce(s, { type: 'endTurn' });
    } else if (r.screen === 'reward') s = r.levelUp ? reduce(s, { type: 'pickTalent', index: 0 }) : reduce(s, { type: 'collectReward' });
    else if (r.screen === 'pack') {
      s = reduce(s, { type: 'pickOption', index: 0 });
      const p = s.run!.pending;
      if (p?.kind === 'faceTarget') s = play(s, { type: 'chooseDie', dieId: s.run!.dice[0].id }, { type: 'chooseFace', faceIndex: 5 });
      else if (p?.kind === 'symbolTarget') s = reduce(s, { type: 'chooseReel', reelId: s.run!.reels[0].id });
    } else if (r.screen === 'crossroads') s = reduce(s, { type: 'visit', node: i % 2 ? 'shop' : 'forge' });
    else if (r.screen === 'shop') s = play(s, { type: 'buy', item: 'heal' }, { type: 'leaveShop' });
    else if (r.screen === 'forge') s = play(s, { type: 'forgeRest' }, { type: 'leaveForge' });
    else if (r.screen === 'path') s = reduce(s, { type: 'nextFight', elite: false });
    else if (r.screen === 'bossCleared') s = reduce(s, { type: 'continueRun' });
  }
  return s;
}

describe('game loop', () => {
  it('starts a run with combat and rolls dice/reels', () => {
    const s = play(initialState(42), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    expect(s.run?.screen).toBe('combat');
    expect(s.run?.combat?.dice).toHaveLength(2);
    expect(s.run?.combat?.reels).toHaveLength(3);
  });

  it('rejects locked archetypes and invalid actions without changing state', () => {
    const s0 = initialState(1);
    expect(reduce(s0, { type: 'startRun', archetype: 'assassin', ascension: 0 })).toBe(s0);
    const s1 = play(s0, { type: 'startRun', archetype: 'rogue', ascension: 0 });
    expect(reduce(s1, { type: 'buy', item: 'heal' })).toBe(s1);
    expect(reduce(s1, { type: 'startRun', archetype: 'rogue', ascension: 0 })).toBe(s1);
  });

  it('slotting a die forces a reel symbol; infuse makes it permanent', () => {
    let s = play(initialState(7), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.combat!.dice[0].face = { kind: 'atk', v: 3 };
    s.run!.combat!.dice[1].face = { kind: 'infuse', v: 0 };
    const len = s.run!.reels[2].strip.length;
    s = play(s, { type: 'slotDie', index: 0, reel: 1 }, { type: 'slotDie', index: 1, reel: 2 });
    expect(s.run!.combat!.reels[1].forced).toBe('dagger');
    expect(s.run!.combat!.reels[2].forced).toBe('gem');
    expect(s.run!.reels[2].strip).toHaveLength(len + 1);
  });

  it('xmult faces stack multiplicatively per turn', () => {
    let s = play(initialState(8), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.combat!.dice[0].face = { kind: 'xmult', v: 50 };
    s.run!.combat!.dice[1].face = { kind: 'xmult', v: 50 };
    s = play(s, { type: 'useDie', index: 0 }, { type: 'useDie', index: 1 });
    expect(s.run!.combat!.turnMult).toBeCloseTo(2.25);
  });

  it('nudge and lock consume charges', () => {
    let s = play(initialState(9), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    const pos = s.run!.combat!.reels[0].pos;
    s = reduce(s, { type: 'nudge', reel: 0, dir: 1 });
    expect(s.run!.combat!.nudges).toBe(0);
    expect(s.run!.combat!.reels[0].pos).toBe((pos + 1) % s.run!.combat!.strips[0].length);
    s = reduce(s, { type: 'toggleLock', reel: 2 });
    expect(s.run!.combat!.reels[2].locked).toBe(true);
  });

  it('auto-play ends in game over and awards shards', () => {
    const s = autoPlay(play(initialState(123), { type: 'startRun', archetype: 'rogue', ascension: 0 }), 5000);
    expect(s.run!.screen).toBe('gameover');
    expect(s.meta.shards).toBe(s.run!.summary!.shards);
  });

  it('endless: huge numbers stay finite and fast', () => {
    let s = play(initialState(77), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    const run = s.run!;
    run.floor = 160; // Endless loop 29
    run.relics.push('crown', 'ascendant', 'infinityEdge', 'goldenGun');
    run.permMult = 1e30;
    run.hp = run.maxHp = 1e9;
    s = play(s, { type: 'abandonRun' }, { type: 'toMenu' });
    expect(s.run).toBeNull();
    s = play(initialState(78), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.screen = 'path';
    s.run!.floor = 155;
    s.run!.permMult = 1e40;
    s.run!.hp = s.run!.maxHp = 1e300;
    s.run!.combat = null;
    s = reduce(s, { type: 'nextFight', elite: false });
    expect(s.run!.blights.length).toBe(1);
    expect(s.run!.combat!.enemy.maxHp).toBeGreaterThan(1e9);
    const t0 = Date.now();
    s = autoPlay(s, 300);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(Number.isFinite(s.run!.stats.damageDealt)).toBe(true);
  });

  it('elite path gives a mythic pack with a mythic relic', () => {
    let s = play(initialState(5), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.screen = 'path';
    s.run!.combat = null;
    s = reduce(s, { type: 'nextFight', elite: true });
    expect(s.run!.combat!.enemy.kind).toBe('elite');
    s.run!.combat!.enemy.hp = 1;
    s.run!.combat!.dice[0].face = { kind: 'atk', v: 5 };
    s = play(s, { type: 'useDie', index: 0 }, { type: 'collectReward' });
    expect(s.run!.pack!.kind).toBe('mythic');
    const rarities = s.run!.pack!.options.map((o) => (o.kind === 'relic' ? RELICS[o.relic].rarity : -1));
    expect(rarities).toContain(3);
    expect(Math.min(...rarities)).toBeGreaterThanOrEqual(2);
  });

  it('forge fuses dice and symbols', () => {
    let s = play(initialState(11), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.screen = 'forge';
    s.run!.combat = null;
    const [a, b] = s.run!.dice;
    const fused = fuseDiceFaces(a, b);
    s = play(s, { type: 'forgeFuseDice' }, { type: 'chooseDie', dieId: a.id }, { type: 'chooseDie', dieId: b.id });
    expect(s.run!.dice).toHaveLength(1);
    expect(s.run!.dice[0].faces).toEqual(fused);
    expect(reduce(s, { type: 'forgeRest' })).toBe(s); // one action per forge
    let t = play(initialState(12), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    t.run!.screen = 'forge';
    t.run!.combat = null;
    const total = t.run!.reels.reduce((n, r) => n + r.strip.length, 0);
    t = play(t, { type: 'forgeFuseSymbol' }, { type: 'chooseSymType', sym: 'dagger' });
    expect(t.run!.symLevels.dagger).toBe(1);
    expect(t.run!.reels.reduce((n, r) => n + r.strip.length, 0)).toBe(total - 2);
  });

  it('act 3 boss offers cash out or endless', () => {
    let s = play(initialState(13), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.floor = 15;
    s.run!.screen = 'bossCleared';
    s.run!.combat = null;
    const cont = reduce(s, { type: 'continueRun' });
    expect(cont.run!.endless).toBe(true);
    expect(cont.run!.screen).toBe('crossroads');
    s = reduce(s, { type: 'prestige' });
    expect(s.run!.summary!.result).toBe('victory');
    expect(s.meta.maxAscension).toBe(1);
  });

  it('meta unlocks spend shards', () => {
    const s0 = initialState(1);
    s0.meta.shards = 30;
    const s = play(s0, { type: 'buyMeta', what: 'archetype', id: 'assassin' }, { type: 'buyMeta', what: 'tier' });
    expect(s.meta.unlockedArchetypes).toContain('assassin');
    expect(s.meta.packTier).toBe(0);
    expect(s.meta.shards).toBe(18);
  });

  it('prestige multiplies shards; saves round-trip and migrate', () => {
    expect(shardsFor(120, 0, 'prestige')).toBe(15);
    expect(shardsFor(120, 2, 'death')).toBe(13);
    const s = play(initialState(3), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    expect(deserialize(serialize(s))?.run?.floor).toBe(1);
    expect(deserialize('garbage')).toBeNull();
    const old = deserialize(JSON.stringify({ ...s, version: 1, meta: { ...s.meta, shards: 9 } }));
    expect(old?.run).toBeNull();
    expect(old?.meta.shards).toBe(9);
  });
});

import { applyRings, RINGS, type RingCtx } from '../src/game/rings';
import type { RingInst } from '../src/game/types';

const rctx: RingCtx = {
  firstFire: false, hpRatio: 1, respins: 1, gold: 0, uniqueSyms: 6, payline: ['dagger', 'shield', 'coin'], diceSum: 5,
  chains: [1, 1, 1], block: 0, enemyPoison: 0, enemyBleed: 0, enemyChill: 0, floor: 1, turn: 1, power: 0, rand: 0.9, ringSlots: 4,
};
const ring = (key: string, grow = 0): RingInst => ({ uid: key, key, grow });

describe('rings', () => {
  it('has rings across all four rarities', () => {
    expect(Object.keys(RINGS).length).toBeGreaterThanOrEqual(18);
    expect(new Set(Object.values(RINGS).map((r) => r.rarity))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('order matters: +flat before ×mult is multiplied', () => {
    const a = applyRings([ring('ironLoop'), ring('glass')], rctx, 10, 1);
    const b = applyRings([ring('glass'), ring('ironLoop')], rctx, 10, 1);
    expect(a.damage).toBe(60); // (10+10)×3
    expect(b.damage).toBe(40); // 10×3+10
    expect(a.triggers.map((t) => t.index)).toEqual([0, 1]);
  });

  it('conditional rings check their trigger', () => {
    expect(applyRings([ring('alpha')], rctx, 10, 1).damage).toBe(10);
    expect(applyRings([ring('alpha')], { ...rctx, firstFire: true }, 10, 1).damage).toBe(40);
    expect(applyRings([ring('luckySeven')], { ...rctx, diceSum: 7 }, 10, 1).damage).toBe(70);
    expect(applyRings([ring('lastStand')], { ...rctx, hpRatio: 0.2 }, 10, 1).damage).toBe(50);
    expect(applyRings([ring('twinFang')], { ...rctx, payline: ['dagger', 'dagger', 'dagger'] }, 10, 1).damage).toBe(40);
    expect(applyRings([ring('minimalist')], { ...rctx, uniqueSyms: 3 }, 10, 1).damage).toBe(30);
    expect(applyRings([ring('midasRing')], { ...rctx, gold: 100 }, 10, 1).damage).toBe(20);
  });

  it('echo re-triggers the ring to its left, singularity squares, golden ratio scales with position', () => {
    expect(applyRings([ring('glass'), ring('echo')], rctx, 10, 1).damage).toBe(90);
    expect(applyRings([ring('glass'), ring('singularity')], rctx, 10, 1).damage).toBe(90);
    expect(applyRings([ring('coil'), ring('coil'), ring('goldenRatio')], rctx, 100, 1).damage).toBe(Math.round(100 * 1.44 * 1.618 ** 2));
    expect(applyRings([ring('infinity', 1.5)], rctx, 10, 1).damage).toBe(25);
  });

  it('flat rings create damage even when the payline dealt none', () => {
    const r = applyRings([ring('copperBand')], rctx, 0, 4);
    expect(r.damage).toBe(12);
    expect(r.factor).toBe(1);
  });

  it('extreme stacks stay finite', () => {
    const rail = Array.from({ length: 6 }, () => ring('singularity'));
    const r = applyRings([ring('glass'), ...rail], rctx, 1e200, 1);
    expect(Number.isFinite(r.damage)).toBe(true);
  });

  it('shop pedestal, ring slots, selling and reordering', () => {
    let s = play(initialState(21), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.combat = null;
    s.run!.screen = 'crossroads';
    s.run!.gold = 5000;
    s = reduce(s, { type: 'visit', node: 'shop' });
    const ped = s.run!.shop.filter((i) => i.ring);
    expect(ped).toHaveLength(2);
    s = play(s, { type: 'buy', item: 'pedestal1' }, { type: 'buy', item: 'pedestal2' }, { type: 'buy', item: 'ringSlot' });
    expect(s.run!.rings.map((r) => r.key)).toEqual(ped.map((p) => p.ring));
    expect(s.run!.ringSlots).toBe(5);
    s = reduce(s, { type: 'moveRing', from: 1, to: 0 });
    expect(s.run!.rings[0].key).toBe(ped[1].ring);
    const gold = s.run!.gold;
    s = reduce(s, { type: 'sellRing', index: 0 });
    expect(s.run!.rings).toHaveLength(1);
    expect(s.run!.gold).toBeGreaterThan(gold);
  });

  it('rings apply during combat fire and grow', () => {
    let s = play(initialState(31), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.rings = [{ uid: 'a', key: 'alpha', grow: 0 }, { uid: 't', key: 'tinkerer', grow: 0 }];
    const c = s.run!.combat!;
    c.reels.forEach((r) => (r.forced = 'dagger'));
    c.enemy.hp = c.enemy.maxHp = 10_000;
    s = reduce(s, { type: 'nudge', reel: 0, dir: 1 }); // nudge is blocked on forced reels → invalid, state unchanged
    s.run!.combat!.reels[0].forced = null;
    s = reduce(s, { type: 'nudge', reel: 0, dir: 1 });
    expect(s.run!.rings[1].grow).toBeCloseTo(0.1);
    s.run!.combat!.reels[0].forced = 'dagger';
    s = reduce(s, { type: 'fire' });
    expect(s.events.some((e) => e.kind === 'ring' && e.ring === 0 && e.text === '×4!')).toBe(true);
    // 3 daggers, edge 3 → 4 hits × 5 = 20 base (50% pierce, no block) → ×4 alpha ×1.1 tinkerer = 88
    expect(10_000 - s.run!.combat!.enemy.hp).toBe(88);
  });
});

import { ARCHETYPES as AR, BLIGHTS as BL, ENEMIES as EN, FACE_INFO as FI, RELICS as RE, SYMBOLS as SY } from '../src/game/data';
import { SPRITES } from '../src/art/sprites';
import { resolvePayline as rp } from '../src/game/engine';

describe('content expansion', () => {
  it('has the expanded content counts', () => {
    expect(Object.keys(SY).length).toBeGreaterThanOrEqual(23);
    expect(Object.keys(FI).length).toBeGreaterThanOrEqual(30);
    expect(Object.keys(RE).length).toBeGreaterThanOrEqual(52);
    expect(Object.keys(RINGS).length).toBeGreaterThanOrEqual(41);
    expect(Object.keys(AR).length).toBe(14);
    expect(Object.keys(BL).length).toBeGreaterThanOrEqual(17);
    expect(EN.flatMap((a) => [...a.normal, ...a.elite, ...a.boss]).length).toBeGreaterThanOrEqual(32);
  });
  it('every referenced sprite exists', () => {
    const base = (n: string) => n.split('@')[0];
    const names = [
      ...Object.keys(SY), ...Object.values(FI).map((f) => f.sprite), ...Object.values(RE).map((r) => r.sprite),
      ...Object.values(AR).map((a) => a.sprite), ...EN.flatMap((a) => [...a.normal, ...a.elite, ...a.boss]).map((e) => e.sprite),
    ];
    for (const n of names) expect(SPRITES[base(n)], n).toBeDefined();
  });
  const ctx = { relics: [] as string[], edge: 0, power: 0, symLevels: {}, enemyMaxHp: 100, pmult: 1 };
  it('new symbols resolve', () => {
    const bomb = rp(['bomb', 'bomb', 'blank'], ctx);
    expect(bomb.trueDmg).toBe(Math.round(6 * 2 * 1.25));
    expect(bomb.selfDmg).toBe(2);
    expect(rp(['bomb', 'bomb', 'blank'], { ...ctx, relics: ['blastShield'] }).selfDmg).toBe(0);
    const bolt = rp(['bolt', 'bolt', 'bolt'], ctx);
    expect(bolt.hits[0]).toMatchObject({ pierce: 1, count: 3 });
    expect(rp(['star', 'star', 'star'], ctx).powerGain).toBe(4);
    expect(rp(['ice', 'blank', 'ice'], ctx).chill).toBe(2);
    expect(rp(['key', 'key', 'key'], ctx)).toMatchObject({ locks: 3, respins: 2 });
    expect(rp(['vortex', 'vortex', 'blank'], ctx).statusMult).toBe(2);
    expect(rp(['eye', 'blank', 'dagger'], ctx).edge).toBe(2);
    expect(rp(['tiara', 'tiara', 'tiara'], ctx).gold).toBe(Math.round(5 * 3 * 1.75 * 2));
    expect(rp(['bell', 'dagger', 'shield'], ctx).trueDmg).toBe(6);
    const moon = rp(['moon', 'moon', 'blank'], ctx);
    expect(moon.block).toBe(5);
    expect(moon.heal).toBe(3);
  });
  it('new rings: void, king, mirror, gambler', () => {
    expect(applyRings([ring('voidRing')], rctx, 10, 1).damage).toBe(55);
    expect(applyRings([ring('kingRing'), ring('phoenix')], rctx, 10, 1).damage).toBe(40);
    expect(applyRings([ring('mirrorRing'), ring('glass')], rctx, 10, 1).damage).toBe(90);
    expect(applyRings([ring('gamblerRing')], { ...rctx, rand: 0.1 }, 10, 1).damage).toBe(30);
  });
});
