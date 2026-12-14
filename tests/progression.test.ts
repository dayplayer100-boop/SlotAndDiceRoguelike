import { describe, expect, it } from 'vitest';
import { ARCHETYPE_ORDER, RELICS } from '../src/game/data';
import {
  deserialize, initialState, reduce, resolvePayline, serialize, setTier, skillUsable, ultUsable, visibleSym, type Action, type PaylineCtx,
} from '../src/game/engine';
import {
  ALT_REEL, EVOLUTIONS, masteryLevel, SIGNATURE_RING, SKILLS, TALENTS, TREE, ULTS, xpToNext,
} from '../src/game/progression';
import { applyRings, RINGS } from '../src/game/rings';
import type { ArchetypeId, GameState } from '../src/game/types';

const play = (s: GameState, ...as: Action[]) => as.reduce(reduce, s);
const ALL = [...ARCHETYPE_ORDER];

function start(hero: ArchetypeId, seed = 7, meta?: Partial<GameState['meta']>): GameState {
  const s = initialState(seed);
  s.meta.unlockedArchetypes = ALL;
  Object.assign(s.meta, meta);
  return reduce(s, { type: 'startRun', archetype: hero, ascension: 0 });
}

describe('spec data', () => {
  it('has 14 skills/ults, 48 talents (4 per tag), 33 tree nodes = 877 shards', () => {
    expect(Object.keys(SKILLS)).toHaveLength(14);
    expect(Object.keys(ULTS)).toHaveLength(14);
    const talents = Object.values(TALENTS);
    expect(talents).toHaveLength(48);
    const perTag = new Map<string, number>();
    talents.forEach((t) => perTag.set(t.tag, (perTag.get(t.tag) ?? 0) + 1));
    expect([...perTag.values()].every((n) => n === 4)).toBe(true);
    expect(perTag.size).toBe(12);
    expect(TREE).toHaveLength(33);
    expect(TREE.reduce((n, t) => n + t.cost, 0)).toBe(877);
    expect(TREE.filter((t) => t.isKeystone).map((t) => t.id).sort()).toEqual(['K3', 'K7', 'M3', 'M7', 'S3', 'S7', 'T3', 'T7']);
    expect(EVOLUTIONS).toHaveLength(12);
    for (const ev of EVOLUTIONS) expect(ev.resultType === 'ring' ? RINGS[ev.resultId] : RELICS[ev.resultId]).toBeDefined();
    for (const id of ALL) {
      expect(ALT_REEL[id]).toHaveLength(8);
      expect(RINGS[SIGNATURE_RING[id]]).toBeDefined();
    }
  });

  it('keeps German strings short (name ≤ 22, desc ≤ 110)', () => {
    const all = [...Object.values(SKILLS), ...Object.values(ULTS), ...Object.values(TALENTS), ...TREE, ...EVOLUTIONS];
    for (const d of all) {
      expect(d.name.length, d.name).toBeLessThanOrEqual(22);
      expect(d.desc.length, d.desc).toBeLessThanOrEqual(110);
    }
  });

  it('xp and mastery curves', () => {
    expect(xpToNext(1)).toBe(45);
    expect(xpToNext(3)).toBe(25 + 45 + 45);
    expect([0, 99, 100, 300, 600, 1000].map(masteryLevel)).toEqual([1, 1, 2, 3, 4, 5]);
  });
});

describe('skills & ults', () => {
  it('assassin skill: +3 edge, doubles bleed, then cooldown', () => {
    let s = start('assassin');
    s.run!.combat!.enemy.bleed = 4;
    const edge = s.run!.combat!.edge;
    s = reduce(s, { type: 'useSkill' });
    const c = s.run!.combat!;
    expect(c.edge).toBe(edge + 3);
    expect(c.enemy.bleed).toBe(8);
    expect(c.skillCd).toBe(2);
    expect(reduce(s, { type: 'useSkill' })).toBe(s); // auf Abklingzeit → ungültig
  });

  it('rogue skill forces the most common line symbol onto the chosen reel', () => {
    let s = start('rogue');
    const c0 = s.run!.combat!;
    c0.reels[1].forced = 'coin';
    c0.reels[2].forced = 'coin';
    s = play(s, { type: 'useSkill' });
    expect(s.run!.combat!.pendingTarget).toBe('reel');
    s = reduce(s, { type: 'targetSkill', index: 0 });
    const c = s.run!.combat!;
    expect(c.pendingTarget).toBeUndefined();
    expect(c.skillCd).toBeGreaterThan(0);
    expect(c.reels[0].forced).toBe('coin');
  });

  it('locksmith picks a reel, then a symbol of its strip', () => {
    let s = play(start('locksmith'), { type: 'useSkill' }, { type: 'targetSkill', index: 1 });
    expect(s.run!.combat!.pendingTarget).toBe('symbol');
    const strip = s.run!.combat!.strips[1];
    const k = strip.indexOf('key');
    s = reduce(s, { type: 'targetSkill', index: k });
    expect(s.run!.combat!.reels[1].pos).toBe(k);
    expect(s.run!.combat!.skillCd).toBe(2);
  });

  it('firing charges the ult (+15), ult needs 100 and works once per turn', () => {
    let s = start('paladin');
    s.run!.combat!.enemy.hp = s.run!.combat!.enemy.maxHp = 10_000;
    (['shield', 'coin', 'heart'] as const).forEach((y, i) => (s.run!.combat!.reels[i].forced = y));
    s = reduce(s, { type: 'fire' });
    expect(s.run!.combat!.ultCharge).toBe(15);
    s.run!.combat!.ultCharge = 100;
    s.run!.combat!.playerBlock = 10;
    const hp = s.run!.combat!.enemy.hp;
    s = reduce(s, { type: 'useUlt' });
    expect(s.run!.combat!.enemy.hp).toBe(hp - 20);
    s.run!.combat!.ultCharge = 100;
    expect(ultUsable(s.run!)).toBe(false);
  });

  it('seer ult: choose a symbol for every reel', () => {
    let s = start('seer');
    s.run!.combat!.ultCharge = 100;
    s = reduce(s, { type: 'useUlt' });
    const n = s.run!.combat!.reels.length;
    for (let i = 0; i < n; i++) s = reduce(s, { type: 'targetSkill', index: 0 });
    const c = s.run!.combat!;
    expect(c.pendingTarget).toBeUndefined();
    c.reels.forEach((r, i) => expect(r.forced).toBe(c.strips[i][0]));
  });

  it('every hero skill and ult resolves without errors', () => {
    for (const id of ALL) {
      let s = start(id, 11);
      const c = s.run!.combat!;
      c.playerBlock = 5;
      c.enemy.poison = 5;
      if (skillUsable(s.run!)) {
        s = reduce(s, { type: 'useSkill' });
        if (s.run!.combat?.pendingTarget) s = reduce(s, { type: 'targetSkill', index: 0 });
        if (s.run!.combat?.pendingTarget) s = reduce(s, { type: 'targetSkill', index: 0 });
      }
      expect(s.run!.combat?.skillCd ?? 1, id).toBeGreaterThan(0);
      s.run!.combat!.ultCharge = 100;
      s = reduce(s, { type: 'useUlt' });
      expect(s.run!.combat?.ultCharge ?? 0, id).toBe(0);
    }
  });
});

describe('xp, level-up & talents', () => {
  it('kill grants xp; level-up blocks reward until a talent is picked', () => {
    let s = start('rogue');
    s.run!.xp = 40;
    s.run!.combat!.enemy.hp = 1;
    s.run!.combat!.reels.forEach((r) => (r.forced = 'dagger'));
    s = reduce(s, { type: 'fire' });
    expect(s.run!.screen).toBe('reward');
    expect(s.run!.lv).toBe(2);
    const lu = s.run!.levelUp!;
    expect(new Set(lu.options).size).toBe(3);
    expect(reduce(s, { type: 'collectReward' })).toBe(s);
    s = reduce(s, { type: 'pickTalent', index: 0 });
    expect(s.run!.talents[lu.options[0]]).toBe(1);
    expect(s.run!.levelUp).toBeNull();
  });

  it('Doppelstich: 2-dagger chain counts as 3', () => {
    const ctx: PaylineCtx = { relics: [], edge: 0, power: 0, symLevels: {}, enemyMaxHp: 100, pmult: 1 };
    const plain = resolvePayline(['dagger', 'dagger', 'blank'], ctx);
    const stab = resolvePayline(['dagger', 'dagger', 'blank'], { ...ctx, mods: { doubleStab: true } });
    expect(stab.hits[0].count).toBe(plain.hits[0].count + 1);
    expect(stab.hits[0].dmg).toBeGreaterThan(plain.hits[0].dmg);
  });

  it('Festung gives start block in the next combat', () => {
    const s = start('rogue');
    s.run!.talents.fortress = 2;
    s.run!.screen = 'path';
    s.run!.combat = null;
    const n = reduce(s, { type: 'nextFight', elite: false });
    expect(n.run!.combat!.playerBlock).toBeGreaterThanOrEqual(16);
  });
});

describe('casino-lizenz & mastery', () => {
  it('nodes need the root, the previous node and shards', () => {
    const s = initialState(1);
    s.meta.shards = 100;
    expect(reduce(s, { type: 'unlockNode', id: 'M1' })).toBe(s);
    const a = play(s, { type: 'unlockNode', id: 'L0' }, { type: 'unlockNode', id: 'M1' });
    expect(a.meta.unlockedNodes).toEqual(['L0', 'M1']);
    expect(a.meta.shards).toBe(100 - 5 - 8);
    expect(reduce(a, { type: 'unlockNode', id: 'M3' })).toBe(a);
  });

  it('start nodes: gold, ring slots, HP', () => {
    const s = start('rogue', 3, { unlockedNodes: ['L0', 'T1', 'T7', 'K5'] });
    expect(s.run!.gold).toBe(25 + 15);
    expect(s.run!.ringSlots).toBe(5);
    expect(s.run!.maxHp).toBe(60 + 6);
  });

  it('M3 allows nudging by 2; without it ±2 is invalid', () => {
    const a = start('rogue');
    expect(reduce(a, { type: 'nudge', reel: 0, dir: 2 })).toBe(a);
    const b = start('rogue', 7, { unlockedNodes: ['L0', 'M1', 'M2', 'M3'] });
    const pos = b.run!.combat!.reels[0].pos;
    const n = reduce(b, { type: 'nudge', reel: 0, dir: 2 });
    expect(n.run!.combat!.reels[0].pos).toBe((pos + 2) % n.run!.combat!.strips[0].length);
  });

  it('finishing a run grants mastery xp; Lv3 adds the signature ring', () => {
    let s = start('rogue');
    s = reduce(s, { type: 'abandonRun' });
    expect(s.meta.heroMastery.rogue.xp).toBe(s.run!.summary!.masteryXp);
    const m = start('rogue', 5, { heroMastery: { rogue: { xp: 300, lv: 3, loadout: 1 } } });
    expect(m.run!.rings.map((r) => r.key)).toContain(SIGNATURE_RING.rogue);
    expect(m.run!.reels[1].strip).toEqual(ALT_REEL.rogue);
  });
});

describe('synergies & evolutions', () => {
  it('set tiers count tagged relics and rings', () => {
    const s = start('pyro');
    s.run!.relics = ['kindling', 'fuse', 'supernova'];
    expect(setTier(s.run!, 'fire')).toBe(1);
  });

  it('Perpetuum Mobile replaces gear + clamp + second wind', () => {
    const s = start('rogue');
    s.run!.relics = ['gear', 'clamp', 'secondWind'];
    s.run!.combat!.enemy.hp = 1;
    s.run!.combat!.reels.forEach((r) => (r.forced = 'dagger'));
    const n = reduce(s, { type: 'fire' });
    expect(n.run!.relics).toEqual(['perpetuum']);
    expect(n.run!.evolutions).toContain('evPerpetuum');
  });

  it('Endlos-Spiegel triggers both neighbours twice without loops', () => {
    const ring = (key: string) => ({ uid: key, key, grow: 0 });
    const ctx = {
      firstFire: false, hpRatio: 0.5, respins: 1, gold: 0, uniqueSyms: 5, payline: [], chains: [], block: 0, enemyPoison: 0,
      enemyBleed: 0, enemyChill: 0, floor: 1, turn: 1, power: 0, rand: 0.9, ringSlots: 6,
    };
    const r = applyRings([ring('coil'), ring('endlessMirror'), ring('coil')], ctx, 100, 1);
    expect(r.damage).toBe(Math.round(100 * 1.2 * 1.2 ** 4 * 1.2));
    const loop = applyRings([ring('endlessMirror'), ring('mirrorRing'), ring('echo')], ctx, 100, 1);
    expect(loop.damage).toBe(100);
  });
});

describe('save migration', () => {
  it('dice-era saves (v3/v4) keep meta progression but drop the old run', () => {
    const s = start('rogue');
    for (const v of [3, 4]) {
      const old = JSON.parse(serialize(s));
      old.version = v;
      old.run.dice = [{ id: 'd1', faces: [], level: 0 }];
      old.meta.shards = 42;
      delete old.meta.unlockedNodes;
      const d = deserialize(JSON.stringify(old))!;
      expect(d.run).toBeNull();
      expect(d.meta.shards).toBe(42);
      expect(d.meta.unlockedNodes).toEqual([]);
    }
    expect(deserialize(serialize(s))!.run!.screen).toBe('combat');
  });
});

// ------------------------------------------------------------ Bot-Simulation (Balance-Rauchtest)

/** Spieler-Heuristik: ohne Paar auf der Linie lohnt ein Nachdreh. */
function hasPair(c: NonNullable<GameState['run']>['combat'] & object) {
  const v = c.reels.map((_, i) => visibleSym(c, i));
  return v.some((y, i) => i > 0 && y !== 'blank' && (y === v[i - 1] || y === 'mult' || v[i - 1] === 'mult'));
}

function bot(s: GameState, steps: number) {
  for (let i = 0; i < steps && s.run && !s.run.summary; i++) {
    const r = s.run;
    const before = s;
    if (r.levelUp) s = reduce(s, { type: 'pickTalent', index: 0 });
    else if (r.screen === 'combat') {
      const c = r.combat!;
      if (c.pendingTarget) {
        for (let k = 0; k < 8 && s === before; k++) s = reduce(s, { type: 'targetSkill', index: k });
        if (s === before) s = reduce(s, { type: 'targetSkill', index: -1 });
      }
      else if (ultUsable(r)) s = reduce(s, { type: 'useUlt' });
      else if (skillUsable(r)) s = reduce(s, { type: 'useSkill' });
      else if (!c.fired && c.respins > 0 && !hasPair(c)) s = reduce(s, { type: 'respin' });
      else if (!c.fired) s = reduce(s, { type: 'fire' });
      else s = reduce(s, { type: 'endTurn' });
    } else if (r.screen === 'reward') s = reduce(s, { type: 'collectReward' });
    else if (r.screen === 'pack') {
      s = reduce(s, { type: 'pickOption', index: 0 });
      const p = s.run!.pending;
      if (p?.kind === 'symbolTarget') s = reduce(s, { type: 'chooseReel', reelId: s.run!.reels[0].id });
      else if (p?.kind === 'ringReplace') s = reduce(s, { type: 'chooseRingReplace', index: 0 });
      if (s.run!.screen === 'pack' && s === before) s = reduce(s, { type: 'skipPack' });
    } else if (r.screen === 'crossroads') s = reduce(s, { type: 'visit', node: i % 2 ? 'shop' : 'forge' });
    else if (r.screen === 'shop') s = play(s, { type: 'buy', item: 'ringPack' }, { type: 'leaveShop' });
    else if (r.screen === 'forge') s = play(s, { type: 'forgeRest' }, { type: 'leaveForge' });
    else if (r.screen === 'path') s = reduce(s, { type: 'nextFight', elite: i % 3 === 0 });
    else if (r.screen === 'bossCleared') s = reduce(s, { type: 'continueRun' });
    if (s === before) s = reduce(s, { type: 'abandonRun' }); // feststeckender Bot → Lauf beenden statt Endlosschleife
  }
  return s;
}

describe('bot simulation', () => {
  it('all 14 heroes finish runs with skills/ults/talents (ohne/mit voller Lizenz) without errors', () => {
    const rows: string[] = [];
    let stuck = 0;
    for (const id of ALL) {
      const res: string[] = [];
      for (const full of [false, true]) {
        const floors: number[] = [];
        for (const seed of [1, 2, 3]) {
          const s0 = initialState(seed * 101);
          s0.meta.unlockedArchetypes = ALL;
          if (full) s0.meta.unlockedNodes = TREE.map((n) => n.id);
          const s = bot(reduce(s0, { type: 'startRun', archetype: id, ascension: 0 }), 6000);
          expect(s.run!.summary, id).toBeTruthy();
          expect(Number.isFinite(s.run!.summary!.score), id).toBe(true);
          if (s.run!.summary!.killedBy === 'Aufgegeben') stuck++;
          floors.push(s.run!.summary!.floor);
        }
        res.push(floors.join('/'));
      }
      rows.push(`${id.padEnd(12)} ohne ${res[0].padEnd(9)} mit Lizenz ${res[1]}`);
    }
    console.log(`Bot-Sim Ebenen:\n${rows.join('\n')}`);
    expect(stuck).toBe(0);
  });
});
