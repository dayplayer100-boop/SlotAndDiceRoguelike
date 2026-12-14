import { describe, expect, it } from 'vitest';
import {
  applyHit, comboMult, deserialize, findChains, initialState, reduce, resolvePayline, serialize, shardsFor, type Action,
} from '../src/game/engine';
import type { GameState } from '../src/game/types';

const ctx = { relics: [] as string[], edge: 0, weak: false };

describe('chains', () => {
  it('groups adjacent symbols and treats multipliers as wild', () => {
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
    expect(r.hits).toEqual([{ dmg: 3, pierce: 0 }]);
    expect(r.edge).toBe(1);
    expect(r.block).toBe(3);
    expect(r.gold).toBe(2);
  });

  it('dagger barrage multi-hits, pierces and consumes edge', () => {
    const r = resolvePayline(['dagger', 'dagger', 'dagger'], { ...ctx, edge: 1 });
    // edge 1+3=4 → hits 3+2=5, per hit ceil(3*1.5)=5
    expect(r.hits).toHaveLength(5);
    expect(r.hits[0]).toEqual({ dmg: 5, pierce: 0.5 });
    expect(r.edge).toBe(0);
    expect(r.edgeConsumed).toBe(4);
    expect(r.crits).toBe(1);
  });

  it('shield chain scales with combo multiplier', () => {
    expect(resolvePayline(['shield', 'shield', 'blank'], ctx).block).toBe(Math.round(3 * 2 * 1.25));
    expect(resolvePayline(['shield', 'shield', 'shield'], ctx).block).toBe(Math.round(3 * 3 * 1.75));
  });

  it('relics modify results', () => {
    const r = resolvePayline(['dagger', 'dagger', 'blank'], { relics: ['serrated', 'whetstone'], edge: 0, weak: false });
    expect(r.hits[0].pierce).toBe(1);
    expect(r.hits[0].dmg).toBe(Math.ceil(4 * 1.25));
  });

  it('weak reduces damage', () => {
    expect(resolvePayline(['dagger', 'blank', 'blank'], { ...ctx, weak: true }).hits[0].dmg).toBe(2);
  });
});

describe('applyHit', () => {
  it('pierce bypasses block', () => {
    const t = { hp: 20, block: 10 };
    expect(applyHit(t, 10, 0.5)).toBe(5);
    expect(t).toEqual({ hp: 15, block: 5 });
  });
});

function play(s: GameState, ...as: Action[]) {
  return as.reduce(reduce, s);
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
  });

  it('slotting a die forces a reel symbol', () => {
    let s = play(initialState(7), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    const c = s.run!.combat!;
    c.dice[0].face = { kind: 'atk', v: 3 };
    s = reduce(s, { type: 'slotDie', index: 0, reel: 1 });
    expect(s.run!.combat!.reels[1].forced).toBe('dagger');
    expect(s.run!.combat!.dice[0].used).toBe(true);
  });

  it('nudge and lock consume charges', () => {
    let s = play(initialState(9), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    const pos = s.run!.combat!.reels[0].pos;
    s = reduce(s, { type: 'nudge', reel: 0, dir: 1 });
    expect(s.run!.combat!.nudges).toBe(0);
    expect(s.run!.combat!.reels[0].pos).toBe((pos + 1) % s.run!.combat!.strips[0].length);
    s = reduce(s, { type: 'toggleLock', reel: 2 });
    expect(s.run!.combat!.reels[2].locked).toBe(true);
    expect(s.run!.combat!.locks).toBe(0);
  });

  it('auto-play reaches game over or victory and awards shards', () => {
    let s = play(initialState(123), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    for (let i = 0; i < 3000 && s.run && !['gameover', 'victory'].includes(s.run.screen); i++) {
      const run = s.run;
      if (run.screen === 'combat') {
        const c = run.combat!;
        const idx = c.dice.findIndex((d) => !d.used);
        s = idx >= 0 ? reduce(s, { type: 'useDie', index: idx }) : reduce(s, { type: 'endTurn' });
      } else if (run.screen === 'reward') s = reduce(s, { type: 'collectReward' });
      else if (run.screen === 'pack') s = reduce(s, { type: 'skipPack' });
      else if (run.screen === 'shop') s = reduce(s, { type: 'leaveShop' });
      else if (run.screen === 'bossCleared') s = reduce(s, { type: 'prestige' });
    }
    expect(['gameover', 'victory']).toContain(s.run!.screen);
    expect(s.run!.summary!.floor).toBeGreaterThanOrEqual(1);
    expect(s.meta.shards).toBe(s.run!.summary!.shards);
  });

  it('pack draft applies a face to a die', () => {
    let s = play(initialState(5), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    s.run!.combat!.enemy.hp = 1;
    s.run!.combat!.dice[0].face = { kind: 'atk', v: 5 };
    s = reduce(s, { type: 'useDie', index: 0 });
    expect(s.run!.screen).toBe('reward');
    s.run!.reward!.freePack = 'dice';
    s = reduce(s, { type: 'collectReward' });
    expect(s.run!.screen).toBe('pack');
    const opt = s.run!.pack!.options[0];
    s = play(s, { type: 'pickOption', index: 0 }, { type: 'chooseDie', dieId: s.run!.dice[0].id }, { type: 'chooseFace', faceIndex: 0 });
    expect(s.run!.screen).toBe('shop');
    expect(opt.kind === 'face' && s.run!.dice[0].faces[0]).toEqual(opt.kind === 'face' && opt.face);
  });

  it('meta unlocks spend shards', () => {
    const s0 = initialState(1);
    s0.meta.shards = 30;
    const s = play(s0, { type: 'buyMeta', what: 'archetype', id: 'assassin' }, { type: 'buyMeta', what: 'tier' });
    expect(s.meta.unlockedArchetypes).toContain('assassin');
    expect(s.meta.packTier).toBe(0); // 18 left < 20
    expect(s.meta.shards).toBe(18);
  });

  it('prestige multiplies shards and save round-trips', () => {
    expect(shardsFor(120, 0, 'prestige')).toBe(15);
    expect(shardsFor(120, 2, 'death')).toBe(13);
    const s = play(initialState(3), { type: 'startRun', archetype: 'rogue', ascension: 0 });
    expect(deserialize(serialize(s))?.run?.floor).toBe(1);
    expect(deserialize('garbage')).toBeNull();
  });
});
