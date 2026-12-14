import type { ArchetypeId, Face, FaceKind, Intent, Sym } from './types';

export const SYMBOLS: Record<Sym, { icon: string; name: string; color: string; desc: string }> = {
  dagger: { icon: '🗡️', name: 'Dagger', color: 'text-rose-300', desc: 'Hit for 3. Builds Edge. 2+ in a row = Dagger Barrage (multi-hit, pierces armor).' },
  shield: { icon: '🛡️', name: 'Shield', color: 'text-sky-300', desc: 'Gain 3 Block. Chains multiply.' },
  coin: { icon: '🪙', name: 'Coin', color: 'text-amber-300', desc: 'Gain 2 Gold. Chains multiply.' },
  poison: { icon: '🧪', name: 'Poison', color: 'text-lime-300', desc: 'Apply 2 Poison. Chains multiply.' },
  mult: { icon: '✴️', name: 'Multiplier', color: 'text-fuchsia-300', desc: 'Wild: joins adjacent chains and adds +0.5 multiplier.' },
  blank: { icon: '▫️', name: 'Blank', color: 'text-zinc-500', desc: 'Dead symbol. Breaks chains.' },
};

export const SYMBOL_BASE: Record<Sym, number> = { dagger: 3, shield: 3, coin: 2, poison: 2, mult: 0, blank: 0 };

export const FACE_INFO: Record<FaceKind, { icon: string; label: string; slot: Sym | null }> = {
  atk: { icon: '⚔️', label: 'Attack', slot: 'dagger' },
  blk: { icon: '🛡️', label: 'Block', slot: 'shield' },
  gold: { icon: '🪙', label: 'Gold', slot: 'coin' },
  poison: { icon: '🧪', label: 'Poison', slot: 'poison' },
  wild: { icon: '✴️', label: 'Wild (+1 respin)', slot: 'mult' },
  nudge: { icon: '↕️', label: '+1 Nudge', slot: null },
  lock: { icon: '🔒', label: '+1 Lock', slot: null },
  heal: { icon: '❤️', label: 'Heal', slot: 'shield' },
  blank: { icon: '·', label: 'Blank', slot: null },
};

export const f = (kind: FaceKind, v = 0): Face => ({ kind, v });

export interface RelicDef {
  name: string;
  icon: string;
  desc: string;
  rarity: 0 | 1 | 2;
}

export const RELICS: Record<string, RelicDef> = {
  whetstone: { name: 'Whetstone', icon: '🪨', desc: 'Dagger base damage +1.', rarity: 0 },
  rivet: { name: 'Iron Rivet', icon: '🔩', desc: 'Shield base block +1.', rarity: 0 },
  luckyCoin: { name: 'Lucky Coin', icon: '🍀', desc: 'Coin chains yield +50% gold.', rarity: 0 },
  gland: { name: 'Toxic Gland', icon: '🫀', desc: 'Poison base +1.', rarity: 0 },
  gear: { name: 'Spare Gear', icon: '⚙️', desc: '+1 Nudge each turn.', rarity: 0 },
  clamp: { name: 'Clamp', icon: '🗜️', desc: '+1 Lock each turn.', rarity: 0 },
  loaded: { name: 'Loaded Die', icon: '🎲', desc: 'Attack faces deal +1 when used directly.', rarity: 0 },
  secondWind: { name: 'Second Wind', icon: '🌬️', desc: '+1 Respin each turn.', rarity: 1 },
  barricade: { name: 'Barricade', icon: '🧱', desc: 'Keep 50% of Block between turns.', rarity: 1 },
  serrated: { name: 'Serrated Edge', icon: '🔪', desc: 'Dagger Barrages fully ignore Block.', rarity: 1 },
  bell: { name: 'Jackpot Bell', icon: '🔔', desc: 'Critical Bursts heal 4 HP.', rarity: 1 },
  midas: { name: 'Midas Edge', icon: '👑', desc: 'Gain 1 Gold per Edge consumed.', rarity: 1 },
  venom: { name: 'Venom Edge', icon: '🐍', desc: 'Each Dagger Barrage hit applies 1 Poison.', rarity: 2 },
  wildHeart: { name: 'Wild Heart', icon: '💜', desc: 'Multipliers add +1.0 instead of +0.5.', rarity: 2 },
  fifthReel: { name: 'Extra Reel', icon: '🎰', desc: 'Adds a reel (max 5).', rarity: 2 },
  sharpMind: { name: 'Sharp Mind', icon: '🧠', desc: 'Start each combat with 2 Edge.', rarity: 1 },
};

export interface ArchetypeDef {
  name: string;
  icon: string;
  desc: string;
  cost: number;
  hp: number;
  gold: number;
  dice: Face[][];
  reels: Sym[][];
  relics: string[];
}

const STD_STRIP: Sym[] = ['dagger', 'dagger', 'dagger', 'shield', 'shield', 'coin', 'poison', 'blank'];

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  rogue: {
    name: 'Rogue', icon: '🧥', desc: 'Balanced reels and dice. A solid start.', cost: 0, hp: 60, gold: 25,
    dice: [
      [f('atk', 3), f('atk', 4), f('blk', 3), f('blk', 4), f('nudge'), f('gold', 3)],
      [f('atk', 3), f('atk', 5), f('blk', 4), f('lock'), f('poison', 2), f('wild')],
    ],
    reels: [STD_STRIP, STD_STRIP, STD_STRIP],
    relics: [],
  },
  assassin: {
    name: 'Assassin', icon: '🥷', desc: 'Dagger specialist. Barrages ignore armor. Fragile.', cost: 12, hp: 48, gold: 20,
    dice: [
      [f('atk', 4), f('atk', 5), f('atk', 6), f('nudge'), f('nudge'), f('blk', 3)],
      [f('atk', 3), f('wild'), f('lock'), f('blk', 4), f('atk', 4), f('nudge')],
    ],
    reels: [
      ['dagger', 'dagger', 'dagger', 'dagger', 'shield', 'shield', 'mult', 'blank'],
      ['dagger', 'dagger', 'dagger', 'dagger', 'shield', 'coin', 'blank', 'blank'],
      ['dagger', 'dagger', 'dagger', 'shield', 'shield', 'poison', 'mult', 'blank'],
    ],
    relics: ['serrated'],
  },
  highroller: {
    name: 'High Roller', icon: '🎩', desc: 'Four reels, coin-heavy, extra respins. Buy your way up.', cost: 25, hp: 55, gold: 60,
    dice: [
      [f('gold', 4), f('atk', 4), f('blk', 4), f('wild'), f('nudge'), f('lock')],
      [f('atk', 3), f('atk', 5), f('gold', 3), f('blk', 3), f('wild'), f('nudge')],
    ],
    reels: [
      ['dagger', 'dagger', 'coin', 'coin', 'shield', 'shield', 'mult', 'blank'],
      ['dagger', 'dagger', 'coin', 'coin', 'shield', 'blank', 'mult', 'blank'],
      ['dagger', 'dagger', 'coin', 'shield', 'shield', 'poison', 'blank', 'blank'],
      ['dagger', 'coin', 'coin', 'shield', 'dagger', 'mult', 'blank', 'blank'],
    ],
    relics: ['luckyCoin', 'secondWind'],
  },
  alchemist: {
    name: 'Alchemist', icon: '⚗️', desc: 'Poison chains and healing brews. Wins the long game.', cost: 40, hp: 58, gold: 30,
    dice: [
      [f('poison', 3), f('poison', 4), f('heal', 3), f('blk', 4), f('lock'), f('atk', 3)],
      [f('poison', 2), f('blk', 5), f('heal', 4), f('wild'), f('nudge'), f('atk', 4)],
    ],
    reels: [
      ['poison', 'poison', 'poison', 'shield', 'shield', 'dagger', 'coin', 'blank'],
      ['poison', 'poison', 'poison', 'shield', 'dagger', 'dagger', 'mult', 'blank'],
      ['poison', 'poison', 'shield', 'shield', 'dagger', 'coin', 'blank', 'blank'],
    ],
    relics: ['gland'],
  },
};

export const ARCHETYPE_ORDER: ArchetypeId[] = ['rogue', 'assassin', 'highroller', 'alchemist'];

export interface EnemyDef {
  name: string;
  emoji: string;
  hp: number;
  intents: Intent[];
}

const atk = (v: number, hits = 1): Intent => ({ type: 'attack', v, hits });
const blk = (v: number): Intent => ({ type: 'block', v });

export const ENEMIES: { normal: EnemyDef[]; elite: EnemyDef[]; boss: EnemyDef[] }[] = [
  {
    normal: [
      { name: 'Slot Rat', emoji: '🐀', hp: 22, intents: [atk(5), atk(3, 2), blk(5)] },
      { name: 'Coin Mimic', emoji: '🪤', hp: 26, intents: [blk(6), atk(7), { type: 'debuff', debuff: 'jam', v: 1 }] },
      { name: 'Bone Croupier', emoji: '💀', hp: 24, intents: [atk(6), { type: 'debuff', debuff: 'weak', v: 2 }, atk(4, 2)] },
      { name: 'Toad Bookie', emoji: '🐸', hp: 28, intents: [{ type: 'debuff', debuff: 'poison', v: 3 }, atk(6), blk(6)] },
    ],
    elite: [{ name: 'Pit Boss', emoji: '🦍', hp: 52, intents: [atk(9), { type: 'charge' }, atk(8), { type: 'attackBlock', v: 6, b: 8 }] }],
    boss: [{ name: 'The House', emoji: '🎰', hp: 85, intents: [{ type: 'attackBlock', v: 8, b: 10 }, { type: 'debuff', debuff: 'jam', v: 2 }, atk(5, 3), { type: 'charge' }, atk(12)] }],
  },
  {
    normal: [
      { name: 'Card Shark', emoji: '🦈', hp: 40, intents: [atk(8), atk(4, 3), blk(9)] },
      { name: 'Dice Golem', emoji: '🗿', hp: 50, intents: [blk(12), atk(12), { type: 'debuff', debuff: 'weak', v: 2 }] },
      { name: 'Venom Dealer', emoji: '🦂', hp: 42, intents: [{ type: 'debuff', debuff: 'poison', v: 5 }, atk(9), { type: 'attackBlock', v: 6, b: 6 }] },
    ],
    elite: [{ name: 'Twin Jesters', emoji: '🃏', hp: 85, intents: [atk(6, 3), { type: 'debuff', debuff: 'jam', v: 2 }, { type: 'charge' }, atk(12), blk(14)] }],
    boss: [{ name: 'Lady Fortuna', emoji: '🎡', hp: 150, intents: [atk(7, 3), { type: 'heal', v: 15 }, { type: 'debuff', debuff: 'weak', v: 2 }, { type: 'charge' }, atk(18), blk(18)] }],
  },
  {
    normal: [
      { name: 'Vault Wraith', emoji: '👻', hp: 62, intents: [atk(12), { type: 'debuff', debuff: 'jam', v: 2 }, atk(6, 3)] },
      { name: 'Iron Bouncer', emoji: '🤖', hp: 75, intents: [blk(16), { type: 'attackBlock', v: 12, b: 10 }, atk(16)] },
      { name: 'Plague Banker', emoji: '🐀', hp: 66, intents: [{ type: 'debuff', debuff: 'poison', v: 7 }, atk(11), { type: 'debuff', debuff: 'weak', v: 2 }] },
    ],
    elite: [{ name: 'Jackpot Hydra', emoji: '🐉', hp: 130, intents: [atk(7, 4), { type: 'charge' }, atk(15), { type: 'heal', v: 18 }, blk(20)] }],
    boss: [{ name: 'The Dealer Eternal', emoji: '😈', hp: 240, intents: [{ type: 'attackBlock', v: 14, b: 15 }, { type: 'debuff', debuff: 'jam', v: 3 }, atk(8, 4), { type: 'charge' }, atk(22), { type: 'heal', v: 20 }, { type: 'debuff', debuff: 'poison', v: 6 }] }],
  },
];

export const FLOORS_PER_ACT = 5;
export const TOTAL_FLOORS = 15;

export const PACK_TIERS = [
  { name: 'Bronze', cost: 0 },
  { name: 'Silver', cost: 20 },
  { name: 'Gold', cost: 45 },
];

/** Face draft pool per tier (cumulative). */
export const FACE_POOL: Face[][] = [
  [f('atk', 4), f('atk', 5), f('blk', 4), f('blk', 5), f('gold', 4), f('poison', 3), f('nudge'), f('lock'), f('heal', 3)],
  [f('atk', 6), f('blk', 7), f('wild'), f('poison', 5), f('heal', 5), f('gold', 6)],
  [f('atk', 8), f('blk', 9), f('wild'), f('poison', 7), f('heal', 7)],
];

export const SYMBOL_POOL: Sym[][] = [
  ['dagger', 'shield', 'coin', 'poison'],
  ['mult', 'dagger'],
  ['mult'],
];

export const META_UPGRADES = {
  vitalityCost: (lvl: number) => 8 + lvl * 6,
  vitalityMax: 5,
};
