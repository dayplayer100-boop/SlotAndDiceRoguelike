import { describe, expect, it } from 'vitest';
import { LINES, MACHINE_ORDER, MACHINES, RELICS, START_REELS, SYMBOLS } from '../src/game/data';
import {
  cellIndex, deserialize, FINAL_LEVEL, initialState, reduce, serialize, targetFor, type Action,
} from '../src/game/engine';
import { applyRings, RINGS } from '../src/game/rings';
import { findChains, scoreLine } from '../src/game/score';
import type { GameState, RingInst, Sym } from '../src/game/types';

const play = (s: GameState, ...as: Action[]) => as.reduce(reduce, s);
const lctx = { relics: [] as string[], symLevels: {}, permMult: 1 };
const ring = (key: string, grow = 0): RingInst => ({ uid: key, key, grow });

describe('Wertung', () => {
  it('Ketten: Regenbogen verbindet, Nieten trennen', () => {
    expect(findChains(['cherry', 'wild', 'cherry']).map((c) => [c.sym, c.n])).toEqual([['cherry', 3]]);
    expect(findChains(['wild', 'lemon', 'blank', 'lemon']).map((c) => [c.sym, c.n])).toEqual([['lemon', 2], ['lemon', 1]]);
    expect(findChains(['cherry', 'wild', 'lemon']).map((c) => c.n)).toEqual([2, 1]);
  });

  it('Kette: jedes Symbol zählt n-fach, dazu Ketten-Multi', () => {
    const r = scoreLine(['cherry', 'cherry', 'cherry'], lctx);
    expect(r.steps.at(-1)).toMatchObject({ p: r.points, m: r.mult }); // laufende Werte für die Anzeige
    expect(r.points).toBe(27); // 3 × 3 × 3
    expect(r.mult).toBe(5); // 1 + 4
    expect(scoreLine(['cherry', 'lemon', 'bell'], lctx)).toMatchObject({ points: 13, mult: 1 });
  });

  it('Sonder-Symbole: Stern ×1.5, Schädel ×2/−5, Diamant +2 M, Münze Gold, Jackpot', () => {
    expect(scoreLine(['star', 'bar', 'blank'], lctx)).toMatchObject({ points: 10, mult: 1.5 });
    expect(scoreLine(['skull', 'bar', 'blank'], lctx)).toMatchObject({ points: 5, mult: 2 });
    expect(scoreLine(['gem', 'blank', 'coin'], lctx)).toMatchObject({ points: 3, mult: 3, gold: 1 });
    const j = scoreLine(['seven', 'seven', 'seven'], lctx);
    expect(j.jackpot).toBe(true);
    expect(j.mult).toBe(10); // (1+4) × 2
    expect(scoreLine(['seven', 'seven', 'blank'], { ...lctx, relics: ['rigged'] }).jackpot).toBe(true);
  });

  it('Boss-Regeln: Verbot und halbe Ketten', () => {
    expect(scoreLine(['cherry', 'cherry', 'bar'], { ...lctx, ban: 'cherry' })).toMatchObject({ points: 10, mult: 1 });
    expect(scoreLine(['cherry', 'cherry', 'cherry'], { ...lctx, halfChain: true }).mult).toBe(3);
  });

  it('Ringe wirken von links nach rechts', () => {
    const ctx = { line: ['cherry', 'lemon', 'bell'] as Sym[], chains: [], firstSpin: false, lastSpin: false, gold: 0, ringSlots: 5, rand: 0.9, mythics: 0 };
    expect(applyRings([ring('iron'), ring('glass')], ctx, 10, 1).mult).toBe(15); // (1+4)×3
    expect(applyRings([ring('glass'), ring('iron')], ctx, 10, 1).mult).toBe(7); // 1×3+4
    expect(applyRings([ring('copper'), ring('echo')], ctx, 10, 1).points).toBe(50);
    expect(applyRings([ring('echo'), ring('mirror')], ctx, 10, 1).points).toBe(10); // keine Schleife
    expect(applyRings([ring('iron')], ctx, 10, 1, 0).mult).toBe(1); // Ringsperre
    expect(applyRings([ring('voidRing')], ctx, 10, 1).mult).toBe(5);
  });

  it('alle Inhalte haben Texte', () => {
    for (const d of [...Object.values(SYMBOLS), ...Object.values(RELICS), ...Object.values(RINGS), ...Object.values(MACHINES)]) {
      expect(d.name.length).toBeGreaterThan(1);
      expect(d.desc.length).toBeGreaterThan(3);
    }
    expect(Object.keys(RINGS).length).toBeGreaterThanOrEqual(28);
  });
});

function started(seed = 1, machine: GameState['meta']['unlocked'][number] = 'classic') {
  const s = initialState(seed);
  s.meta.unlocked = [...MACHINE_ORDER];
  return reduce(s, { type: 'startRun', machine, ascension: 0 });
}

describe('Spielablauf', () => {
  it('Ebene starten, drehen, Walzen stoppen, Punkte zählen', () => {
    let s = started();
    const p0 = s.run!.play!;
    expect(p0.target).toBe(targetFor(1));
    expect(reduce(s, { type: 'stopReel', reel: 0, pos: 0 })).toBe(s); // dreht noch nicht
    s = reduce(s, { type: 'spin' });
    expect(s.run!.play!.spinning).toBe(true);
    expect(reduce(s, { type: 'spin' })).toBe(s);
    s = play(s, { type: 'stopReel', reel: 0, pos: 0 }, { type: 'stopReel', reel: 1, pos: 0 });
    expect(reduce(s, { type: 'stopReel', reel: 1, pos: 2 })).toBe(s); // schon gestoppt
    s = reduce(s, { type: 'stopReel', reel: 2, pos: 0 });
    const p = s.run!.play!;
    expect(p.spinning).toBe(false);
    expect(p.last!.line).toEqual(['cherry', 'cherry', 'cherry']);
    expect(p.score).toBe(135); // 27 × 5
    expect(s.run!.screen).toBe('cleared');
  });

  it('geschaffte Ebene → Auszahlung → Laden → nächste Ebene', () => {
    let s = started();
    s = play(s, { type: 'spin' }, { type: 'stopReel', reel: 0, pos: 0 }, { type: 'stopReel', reel: 1, pos: 0 }, { type: 'stopReel', reel: 2, pos: 0 });
    const pay = s.run!.payout!;
    expect(pay.total).toBe(pay.base + pay.spins + pay.interest);
    const g = s.run!.gold;
    s = reduce(s, { type: 'collect' });
    expect(s.run!.gold).toBe(g + pay.total);
    expect(s.run!.screen).toBe('shop');
    s = reduce(s, { type: 'leaveShop' });
    expect(s.run!.level).toBe(2);
    expect(s.run!.play!.target).toBe(targetFor(2));
  });

  it('ohne Drehs unter dem Ziel → verloren, Splitter gutgeschrieben', () => {
    let s = started();
    s.run!.play!.target = 1e9;
    for (let i = 0; i < 4; i++) s = play(s, { type: 'spin' }, { type: 'stopReel', reel: 0, pos: 7 }, { type: 'stopReel', reel: 1, pos: 7 }, { type: 'stopReel', reel: 2, pos: 7 });
    expect(s.run!.summary?.result).toBe('gameover');
    expect(s.meta.shards).toBe(s.run!.summary!.shards);
  });

  it('Laden: Ring kaufen, verkaufen, Pack öffnen, Symbol einsetzen', () => {
    let s = started();
    s.run!.screen = 'shop';
    s.run!.gold = 100;
    s = reduce(s, { type: 'reroll' });
    expect(s.run!.gold).toBe(97);
    const r = s.run!.shop.find((i) => i.kind === 'ring')!;
    s = reduce(s, { type: 'buy', id: r.id });
    expect(s.run!.rings).toHaveLength(1);
    s = reduce(s, { type: 'sellRing', index: 0 });
    expect(s.run!.rings).toHaveLength(0);
    s.run!.shop.push({ id: 'pk', kind: 'pack', pack: 'symbol', price: 4, sold: false });
    s = play(s, { type: 'buy', id: 'pk' }, { type: 'pickOption', index: 0 });
    const len = s.run!.reels[0].strip.length;
    const p = s.run!.pending;
    s = reduce(s, { type: 'chooseReel', reelId: s.run!.reels[0].id });
    expect(s.run!.reels[0].strip.length).toBe(len + (p?.kind === 'symbolTarget' ? p.count : 0));
    expect(s.run!.screen).toBe('shop');
  });

  it('alle Automaten starten mit 3 Walzen und 1 Linie', () => {
    for (const m of MACHINE_ORDER) {
      const r = started(1, m).run!;
      expect(r.reels).toHaveLength(START_REELS);
      expect(r.lines).toEqual(['mid']);
    }
    expect(LINES.down.rows(3)).toEqual([0, 1, 2]);
    expect(LINES.up.rows(5)).toEqual([2, 1, 1, 0, 0]);
    expect(LINES.vee.rows(5)).toEqual([0, 1, 2, 1, 0]);
    expect(LINES.roof.rows(3)).toEqual([2, 0, 2]);
  });

  it('mehrere Linien werden einzeln gewertet und addiert', () => {
    let s = started();
    s.run!.lines = ['mid', 'top', 'down'];
    s = play(s, { type: 'spin' }, { type: 'stopReel', reel: 0, pos: 1 }, { type: 'stopReel', reel: 1, pos: 1 }, { type: 'stopReel', reel: 2, pos: 1 });
    const last = s.run!.play!.last!;
    expect(last.lines.map((l) => l.id)).toEqual(['mid', 'top', 'down']);
    const strips = s.run!.play!.strips;
    expect(last.lines[1].line).toEqual(strips.map((st) => st[cellIndex(st, 1, 0)])); // obere Reihe = Feld +1
    expect(last.total).toBe(last.lines.reduce((a, l) => a + l.total, 0));
    expect(last.steps.filter((st) => st.kind === 'line')).toHaveLength(last.lines.filter((l) => l.total > 0).length);
  });

  it('Laden: Gewinnlinie und Walze kaufen', () => {
    let s = started();
    s.run!.screen = 'cleared';
    s.run!.payout = { base: 0, spins: 0, interest: 0, total: 0 };
    s = reduce(s, { type: 'collect' });
    s.run!.gold = 100;
    const line = s.run!.shop.find((i) => i.kind === 'service' && i.service === 'line')!;
    const reel = s.run!.shop.find((i) => i.kind === 'service' && i.service === 'reel')!;
    s = play(s, { type: 'buy', id: line.id }, { type: 'buy', id: reel.id });
    expect(s.run!.lines).toEqual(['mid', 'top']);
    expect(s.run!.reels).toHaveLength(4);
    expect(s.run!.gold).toBe(100 - line.price - reel.price);
    s = reduce(s, { type: 'leaveShop' });
    expect(s.run!.play!.strips).toHaveLength(4);
  });

  it('Magnet rastet auf das linke Symbol ein', () => {
    let s = started();
    s.run!.relics.push('magnet');
    s = play(s, { type: 'spin' }, { type: 'stopReel', reel: 0, pos: 0 }, { type: 'stopReel', reel: 1, pos: 2 });
    expect(s.run!.play!.stops[1]).toBe(1); // lemon→cherry daneben
  });

  it('Spielstände der alten Version behalten die Splitter', () => {
    const old = { version: 5, rng: 1, meta: { shards: 33, totalShards: 50 }, run: { dice: [] }, events: [], eventSeq: 0 };
    const d = deserialize(JSON.stringify(old))!;
    expect(d.meta.shards).toBe(33);
    expect(d.run).toBeNull();
    const s = started();
    expect(deserialize(serialize(s))!.run!.play!.target).toBe(s.run!.play!.target);
    // Build 11 (v6): Lauf bleibt, bekommt die Mittellinie
    const v6 = JSON.parse(serialize(s));
    v6.version = 6;
    delete v6.run.lines;
    const m = deserialize(JSON.stringify(v6))!;
    expect(m.run!.lines).toEqual(['mid']);
    expect(m.run!.level).toBe(1);
  });
});

// ------------------------------------------------------------ Bot (Balance)

/** Bot mit menschlicher Treffsicherheit: wählt unter Landeplatz ±skill das beste Symbol. */
export function bot(s: GameState, rnd: () => number, skill = 1) {
  for (let guard = 0; guard < 20000 && s.run && !s.run.summary; guard++) {
    const r = s.run;
    const before = s;
    if (r.screen === 'play') {
      const p = r.play!;
      if (!p.spinning) s = reduce(s, { type: 'spin' });
      else {
        const i = p.stops.findIndex((v) => v === null);
        const st = p.strips[i];
        const land = Math.floor(rnd() * st.length);
        const left = i > 0 ? p.strips[i - 1][p.stops[i - 1]!] : null;
        let best = land;
        let bestV = -1e9;
        for (let d = -skill; d <= skill; d++) {
          const y = st[(land + d + st.length) % st.length];
          const v = (left && (y === left || y === 'wild') && y !== 'blank' ? 20 : 0) + SYMBOLS[y].points + (['star', 'gem', 'skull'].includes(y) ? 6 : 0) - (y === 'blank' ? 5 : 0);
          if (v > bestV) {
            bestV = v;
            best = land + d;
          }
        }
        s = reduce(s, { type: 'stopReel', reel: i, pos: best });
      }
    } else if (r.screen === 'cleared') s = reduce(s, { type: 'collect' });
    else if (r.screen === 'victory') s = reduce(s, { type: 'cashOut' });
    else if (r.screen === 'pack') {
      s = reduce(s, { type: 'pickOption', index: 0 });
      const pd = s.run!.pending;
      if (pd?.kind === 'symbolTarget') s = reduce(s, { type: 'chooseReel', reelId: s.run!.reels[Math.floor(rnd() * s.run!.reels.length)].id });
      else if (pd) s = reduce(s, { type: 'cancelPending' });
    } else if (r.screen === 'shop') {
      if (r.pending) s = reduce(s, { type: 'cancelPending' });
      else {
        const it = r.shop.find((i) => !i.sold && i.price <= r.gold && (i.kind === 'ring' ? r.rings.length < r.ringSlots : i.kind !== 'service' || i.service === 'line' || i.service === 'reel'));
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
