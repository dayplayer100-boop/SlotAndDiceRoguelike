import { describe, expect, it } from 'vitest';
import { COMBOS, MACHINE_ORDER, MACHINES, RELICS, SYMBOLS } from '../src/game/data';
import {
  deserialize, FINAL_LEVEL, initialState, reduce, serialize, targetFor, type Action,
} from '../src/game/engine';
import { applyRings, RINGS } from '../src/game/rings';
import { findCombo, scoreHand } from '../src/game/score';
import type { GameState, RingInst, Sym, Tile } from '../src/game/types';

const play = (s: GameState, ...as: Action[]) => as.reduce(reduce, s);
const hctx = { relics: [] as string[], symLevels: {}, comboLv: {}, permMult: 1 };
const ring = (key: string, grow = 0): RingInst => ({ uid: key, key, grow });
const S = (t: string) => t.split(' ') as Sym[];

describe('Kombos', () => {
  it('erkennt Kombos, Regenbogen ist Joker, Nieten zählen nie', () => {
    const c = (t: string) => findCombo(S(t)).combo;
    expect(c('cherry lemon bell')).toBe('single');
    expect(c('cherry cherry bell')).toBe('pair');
    expect(c('cherry cherry bell bell')).toBe('twoPair');
    expect(c('cherry cherry cherry')).toBe('triple');
    expect(c('cherry lemon bell bar seven')).toBe('rainbow');
    expect(c('cherry bell heart cherry bell')).toBe('twoPair');
    expect(c('cherry bar heart bar wild')).toBe('triple');
    expect(c('cherry lemon heart heart lemon')).toBe('set'); // alles Süß;
    expect(c('coin gem bell cherry gem')).toBe('pair');
    expect(c('coin gem lemon bar coin')).toBe('pair');
    expect(c('cherry cherry cherry lemon lemon')).toBe('fullHouse');
    expect(c('cherry cherry wild lemon lemon')).toBe('fullHouse');
    expect(c('bar bar bar bar blank')).toBe('four');
    expect(c('bar bar wild bar wild')).toBe('five');
    expect(c('coin gem bell bar wild')).toBe('set'); // alles Schatz
    expect(c('blank blank cherry')).toBe('single');
    expect(findCombo(S('cherry cherry bell')).scoring).toEqual([0, 1]);
    expect(findCombo(S('cherry lemon bar')).scoring).toEqual([2]); // stärkstes Symbol
  });

  it('Wertung: Kombo-Basis + Symbolpunkte, Multi, laufende Werte', () => {
    const r = scoreHand(S('cherry cherry cherry'), hctx);
    expect(r.points).toBe(30 + 9);
    expect(r.mult).toBe(3);
    expect(r.steps[0]).toMatchObject({ kind: 'combo', combo: 'triple' });
    expect(r.steps.at(-1)).toMatchObject({ p: r.points, m: r.mult });
    expect(scoreHand(S('gem gem'), hctx)).toMatchObject({ points: 18, mult: 8 }); // (2+3+3)
    expect(scoreHand(S('star star'), hctx).mult).toBe(4.5); // 2 × 1.5 × 1.5
    expect(scoreHand(S('seven seven seven'), hctx)).toMatchObject({ jackpot: true, mult: 6 });
    expect(scoreHand(S('seven seven'), { ...hctx, relics: ['rigged'] }).jackpot).toBe(true);
    expect(scoreHand(S('cherry cherry'), { ...hctx, comboLv: { pair: 2 } })).toMatchObject({ points: 10 + 30 + 6, mult: 4 });
    expect(scoreHand(S('heart heart'), hctx).extraPlays).toBe(1);
    expect(scoreHand(S('blank blank'), { ...hctx, relics: ['blackHole'] }).combo).toBe('pair');
  });

  it('Boss-Regeln: Verbot und halbe Kombos', () => {
    expect(scoreHand(S('cherry cherry bar'), { ...hctx, ban: 'cherry' })).toMatchObject({ combo: 'single', points: 15 });
    expect(scoreHand(S('cherry cherry cherry cherry'), { ...hctx, halfMult: true }).mult).toBe(3);
  });

  it('Ringe wirken von links nach rechts', () => {
    const ctx = { line: S('cherry lemon bell'), played: S('cherry lemon bell blank'), combo: 'single' as const, chains: [], firstSpin: false, lastSpin: false, gold: 0, ringSlots: 5, rand: 0.9, mythics: 0 };
    expect(applyRings([ring('iron'), ring('glass')], ctx, 10, 1).mult).toBe(15);
    expect(applyRings([ring('glass'), ring('iron')], ctx, 10, 1).mult).toBe(7);
    expect(applyRings([ring('copper'), ring('echo')], ctx, 10, 1).points).toBe(50);
    expect(applyRings([ring('echo'), ring('mirror')], ctx, 10, 1).points).toBe(10);
    expect(applyRings([ring('iron')], ctx, 10, 1, 0).mult).toBe(1);
    expect(applyRings([ring('blankEater')], ctx, 10, 1).points).toBe(30);
    expect(applyRings([ring('pair')], { ...ctx, combo: 'pair' }, 10, 1).mult).toBe(7);
  });

  it('alle Inhalte haben Texte', () => {
    for (const d of [...Object.values(SYMBOLS), ...Object.values(RELICS), ...Object.values(RINGS), ...Object.values(MACHINES), ...Object.values(COMBOS)]) {
      expect(d.name.length).toBeGreaterThan(1);
      expect(d.desc.length).toBeGreaterThan(3);
    }
    for (const m of Object.values(MACHINES)) expect(m.bag.length).toBeGreaterThanOrEqual(24);
    expect(Object.keys(RINGS).length).toBeGreaterThanOrEqual(30);
  });
});

function started(seed = 1, machine: GameState['meta']['unlocked'][number] = 'classic') {
  const s = initialState(seed);
  s.meta.unlocked = [...MACHINE_ORDER];
  return reduce(s, { type: 'startRun', machine, ascension: 0 });
}
const ids = (ts: Tile[]) => ts.map((t) => t.id);

describe('Spielablauf', () => {
  it('Ebene: Hand austeilen, neu drehen, spielen', () => {
    let s = started();
    const p0 = s.run!.play!;
    expect(p0.target).toBe(targetFor(1));
    expect(p0.hand).toHaveLength(8);
    expect(p0.deck.length + p0.hand.length).toBe(s.run!.bag.length);
    expect(reduce(s, { type: 'playHand', ids: ids(p0.hand.slice(0, 6)) })).toBe(s); // max. 5
    s = reduce(s, { type: 'redraw', ids: ids(p0.hand.slice(0, 3)) });
    expect(s.run!.play!.redraws).toBe(2);
    expect(s.run!.play!.hand).toHaveLength(8);
    expect(s.run!.play!.hand.map((t) => t.id)).not.toContain(p0.hand[0].id);
    const h = s.run!.play!.hand;
    s = reduce(s, { type: 'playHand', ids: ids(h.slice(0, 2)) });
    const p = s.run!.play!;
    expect(p.plays).toBe(3);
    expect(p.last!.played.map((t) => t.id)).toEqual(ids(h.slice(0, 2)));
    expect(p.score).toBe(p.last!.total);
    expect(p.hand).toHaveLength(8);
  });

  it('geschaffte Ebene → Auszahlung → Laden → nächste Ebene', () => {
    let s = started();
    s.run!.play!.target = 1;
    s = reduce(s, { type: 'playHand', ids: [s.run!.play!.hand[0].id] });
    expect(s.run!.screen).toBe('cleared');
    const pay = s.run!.payout!;
    expect(pay.total).toBe(pay.base + pay.spins + pay.interest);
    s = reduce(s, { type: 'collect' });
    expect(s.run!.screen).toBe('shop');
    s = reduce(s, { type: 'leaveShop' });
    expect(s.run!.level).toBe(2);
    expect(s.run!.play!.target).toBe(targetFor(2));
  });

  it('ohne Spielzüge unter dem Ziel → verloren, Splitter gutgeschrieben', () => {
    let s = started();
    s.run!.play!.target = 1e12;
    for (let i = 0; i < 4; i++) s = reduce(s, { type: 'playHand', ids: [s.run!.play!.hand[0].id] });
    expect(s.run!.summary?.result).toBe('gameover');
    expect(s.meta.shards).toBe(s.run!.summary!.shards);
  });

  it('Laden: Ring, Plan, Handgröße, Pack, Symbol entfernen', () => {
    let s = started();
    s.run!.play!.target = 1;
    s = play(s, { type: 'playHand', ids: [s.run!.play!.hand[0].id] }, { type: 'collect' });
    s.run!.gold = 100;
    const shop = s.run!.shop;
    const r = shop.find((i) => i.kind === 'ring')!;
    const plan = shop.find((i) => i.kind === 'plan')!;
    const hand = shop.find((i) => i.kind === 'service' && i.service === 'hand')!;
    s = play(s, { type: 'buy', id: r.id }, { type: 'buy', id: plan.id }, { type: 'buy', id: hand.id });
    expect(s.run!.rings).toHaveLength(1);
    expect(Object.values(s.run!.comboLv)).toEqual([1]);
    expect(s.run!.handSize).toBe(9);
    s = reduce(s, { type: 'sellRing', index: 0 });
    expect(s.run!.rings).toHaveLength(0);
    const len = s.run!.bag.length;
    s.run!.shop.push({ id: 'pk', kind: 'pack', pack: 'symbol', price: 4, sold: false });
    s = play(s, { type: 'buy', id: 'pk' }, { type: 'pickOption', index: 0 });
    const added = s.run!.bag.length - len;
    expect(added).toBeGreaterThanOrEqual(2);
    const rm = s.run!.shop.find((i) => i.kind === 'service' && i.service === 'remove')!;
    s = play(s, { type: 'buy', id: rm.id }, { type: 'chooseSymbol', index: 0 });
    expect(s.run!.bag.length).toBe(len + added - 1);
    s = reduce(s, { type: 'leaveShop' });
    expect(s.run!.play!.hand).toHaveLength(9);
  });

  it('Spielstände älterer Versionen behalten die Splitter', () => {
    const old = { version: 7, rng: 1, meta: { shards: 33, totalShards: 50, unlocked: ['classic', 'lucky'] }, run: { reels: [] }, events: [], eventSeq: 0 };
    const d = deserialize(JSON.stringify(old))!;
    expect(d.meta.shards).toBe(33);
    expect(d.meta.unlocked).toEqual(['classic', 'lucky']);
    expect(d.run).toBeNull();
    const v5 = deserialize(JSON.stringify({ ...old, version: 5, meta: { shards: 3, unlocked: ['rogue'] } }))!;
    expect(v5.meta.unlocked).toEqual(['classic']);
    const s = started();
    expect(deserialize(serialize(s))!.run!.play!.hand).toEqual(s.run!.play!.hand);
  });
});

// ------------------------------------------------------------ Bot (Balance)

function subsets(n: number, max: number): number[][] {
  const out: number[][] = [];
  for (let m = 1; m < 1 << n; m++) {
    const sel: number[] = [];
    for (let i = 0; i < n; i++) if (m & (1 << i)) sel.push(i);
    if (sel.length <= max) out.push(sel);
  }
  return out;
}

/** Bot: spielt die punktstärkste Auswahl (ohne Ringe), dreht schwache Hände neu. */
export function bot(s: GameState, rnd: () => number) {
  for (let guard = 0; guard < 20000 && s.run && !s.run.summary; guard++) {
    const r = s.run;
    const before = s;
    if (r.screen === 'play') {
      const p = r.play!;
      const ctx = { relics: r.relics, symLevels: r.symLevels, comboLv: r.comboLv, permMult: r.permMult, ban: p.rule?.sym };
      let best: number[] = [0];
      let bestV = -1;
      for (const sel of subsets(p.hand.length, 5)) {
        const h = scoreHand(sel.map((i) => p.hand[i].sym), ctx);
        const v = h.points * h.mult;
        if (v > bestV) {
          bestV = v;
          best = sel;
        }
      }
      const need = (p.target - p.score) / p.plays;
      if (p.redraws > 0 && bestV < need) {
        const keep = new Set(findCombo(best.map((i) => p.hand[i].sym)).scoring.map((k) => best[k]));
        const toss = p.hand.map((_, i) => i).filter((i) => !keep.has(i)).slice(0, 5);
        if (toss.length) {
          s = reduce(s, { type: 'redraw', ids: toss.map((i) => p.hand[i].id) });
          if (s !== before) continue;
        }
      }
      s = reduce(s, { type: 'playHand', ids: best.map((i) => p.hand[i].id) });
    } else if (r.screen === 'cleared') s = reduce(s, { type: 'collect' });
    else if (r.screen === 'victory') s = reduce(s, { type: 'cashOut' });
    else if (r.screen === 'pack') {
      s = reduce(s, { type: 'pickOption', index: Math.floor(rnd() * r.pack!.options.length) });
      if (s.run!.pending) s = reduce(s, { type: 'cancelPending' });
    } else if (r.screen === 'shop') {
      if (r.pending) s = reduce(s, { type: 'cancelPending' });
      else {
        const it = r.shop.find((i) => !i.sold && i.price <= r.gold && (i.kind === 'ring' ? r.rings.length < r.ringSlots : i.kind !== 'service' || i.service === 'hand'));
        s = it ? reduce(s, { type: 'buy', id: it.id }) : reduce(s, { type: 'leaveShop' });
      }
    }
    if (s === before) s = reduce(s, { type: 'abandonRun' });
  }
  return s;
}

describe('Bot-Simulation', () => {
  it('Läufe enden sauber; Ziele wachsen', () => {
    const rows: string[] = [];
    for (const m of MACHINE_ORDER) {
      const lv: number[] = [];
      for (let seed = 1; seed <= 6; seed++) {
        let k = seed * 9973;
        const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
        const s = bot(started(seed, m), rnd);
        expect(s.run!.summary).not.toBeNull();
        lv.push(s.run!.summary!.level);
      }
      rows.push(`${m.padEnd(8)} ${lv.join('/')}  Ø ${(lv.reduce((a, b) => a + b, 0) / lv.length).toFixed(1)}`);
    }
    console.log(`Bot erreichte Ebene (Ziel: ${FINAL_LEVEL}):\n${rows.join('\n')}`);
    for (let l = 4; l <= 30; l++) expect(targetFor(l)).toBeGreaterThan(targetFor(l - 3));
  });
});
