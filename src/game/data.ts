import type { ArchetypeId, Face, FaceKind, Intent, Sym } from './types';

export const RARITY = ['Common', 'Rare', 'Epic', 'Mythic'] as const;
export const RARITY_COLOR = ['#c2c3c7', '#2ce8f5', '#c050ff', '#feae34'];

export const SYMBOLS: Record<Sym, { name: string; color: string; desc: string }> = {
  dagger: { name: 'Dagger', color: '#e43b44', desc: 'Hit 3 (+Power). Builds Edge. 2+ in a row: Dagger Barrage — multi-hit, 50% pierce.' },
  shield: { name: 'Shield', color: '#2ce8f5', desc: 'Gain 3 Block per symbol. Chains multiply.' },
  coin: { name: 'Coin', color: '#feae34', desc: 'Gain 2 Gold per symbol. Chains multiply.' },
  poison: { name: 'Poison', color: '#b6f05a', desc: 'Apply 2 Poison per symbol. Ticks every enemy turn.' },
  mult: { name: 'Wild', color: '#c050ff', desc: 'Wild: joins adjacent chains, +0.5 combo multiplier.' },
  blank: { name: 'Blank', color: '#5a5a6e', desc: 'Dead symbol. Breaks chains.' },
  bleed: { name: 'Blood', color: '#9e2835', desc: 'Apply 2 Bleed: every Dagger hit deals +Bleed. Decays 1/turn.' },
  flame: { name: 'Flame', color: '#f77622', desc: 'Deal 3 true damage per symbol (ignores Block), ×MULT.' },
  heart: { name: 'Heart', color: '#ff6b97', desc: 'Heal 2 per symbol. Chains multiply.' },
  gem: { name: 'Gem', color: '#63c74d', desc: 'TRUE MULTIPLIER: ×(1 + 0.25 per gem × combo) to all damage this fire. +1 Gold.' },
  skull: { name: 'Skull', color: '#e8e8e8', desc: 'Execute: deal 4% of enemy MAX HP per symbol, ×MULT. Scales in Endless.' },
  clover: { name: 'Clover', color: '#3e8948', desc: '+1 Respin and +1 Nudge per symbol. Fuel for spin engines.' },
  seven: { name: 'Lucky 7', color: '#fee761', desc: '3 in a row: JACKPOT ×3 MULT (4: ×5, 5: ×7). Otherwise 7 Gold each.' },
};

export const SYMBOL_BASE: Record<Sym, number> = {
  dagger: 3, shield: 3, coin: 2, poison: 2, mult: 0, blank: 0, bleed: 2, flame: 3, heart: 2, gem: 0.25, skull: 4, clover: 1, seven: 7,
};

export const FACE_INFO: Record<FaceKind, { sprite: string; label: string; slot: Sym | null; desc: string }> = {
  atk: { sprite: 'dagger', label: 'ATK', slot: 'dagger', desc: 'Deal N damage (×MULT). Slot: Dagger.' },
  blk: { sprite: 'shield', label: 'BLK', slot: 'shield', desc: 'Gain N Block. Slot: Shield.' },
  gold: { sprite: 'coin', label: 'GOLD', slot: 'coin', desc: 'Gain N Gold. Slot: Coin.' },
  poison: { sprite: 'poison', label: 'PSN', slot: 'poison', desc: 'Apply N Poison. Slot: Poison.' },
  wild: { sprite: 'mult', label: 'WILD', slot: 'mult', desc: '+1 Respin. Slot: Wild.' },
  nudge: { sprite: 'arrows', label: 'NUDGE', slot: null, desc: '+1 Nudge charge.' },
  lock: { sprite: 'lock', label: 'LOCK', slot: null, desc: '+1 Lock charge.' },
  heal: { sprite: 'heart', label: 'HEAL', slot: 'heart', desc: 'Heal N. Slot: Heart.' },
  blank: { sprite: 'blank', label: '—', slot: null, desc: 'Nothing.' },
  xmult: { sprite: 'xmult', label: 'xMULT', slot: null, desc: 'This turn all damage ×(1+N%). Stacks multiplicatively.' },
  power: { sprite: 'fist', label: 'POW', slot: null, desc: '+N Power this combat: flat damage on every Dagger hit.' },
  bleed: { sprite: 'bleed', label: 'BLEED', slot: 'bleed', desc: 'Apply N Bleed. Slot: Blood.' },
  fire: { sprite: 'flame', label: 'FIRE', slot: 'flame', desc: 'Deal N true damage (×MULT). Slot: Flame.' },
  gem: { sprite: 'gem', label: 'GEM', slot: 'gem', desc: 'Gain N Gold. Slot: Gem (true multiplier).' },
  skull: { sprite: 'skull', label: 'EXEC', slot: 'skull', desc: 'Deal N% of enemy max HP. Slot: Skull.' },
  clover: { sprite: 'clover', label: 'LUCK', slot: 'clover', desc: '+1 Respin, +1 Nudge. Slot: Clover.' },
  seven: { sprite: 'seven', label: '777', slot: 'seven', desc: 'Gain 7 Gold. Slot: Lucky 7.' },
  infuse: { sprite: 'infuse', label: 'INFUSE', slot: 'gem', desc: 'Use: permanently remove a Blank from a reel. Slot: forces Gem AND permanently adds it to that reel.' },
  reroll: { sprite: 'die', label: 'REROLL', slot: null, desc: 'Reroll all your other unused dice.' },
};

export const f = (kind: FaceKind, v = 0): Face => ({ kind, v });

export interface RelicDef {
  name: string;
  sprite: string;
  desc: string;
  rarity: 0 | 1 | 2 | 3;
}

export const RELICS: Record<string, RelicDef> = {
  // Common
  whetstone: { name: 'Whetstone', sprite: 'dagger', desc: 'Dagger base damage +1.', rarity: 0 },
  rivet: { name: 'Iron Rivet', sprite: 'shield', desc: 'Shield base +1.', rarity: 0 },
  luckyCoin: { name: 'Lucky Coin', sprite: 'coin', desc: 'Coin chains yield +50% Gold.', rarity: 0 },
  gland: { name: 'Toxic Gland', sprite: 'poison', desc: 'Poison base +1.', rarity: 0 },
  gear: { name: 'Spare Gear', sprite: 'arrows', desc: '+1 Nudge each turn.', rarity: 0 },
  clamp: { name: 'Clamp', sprite: 'lock', desc: '+1 Lock each turn.', rarity: 0 },
  loaded: { name: 'Loaded Die', sprite: 'die', desc: 'Attack faces deal +2 when used directly.', rarity: 0 },
  leech: { name: 'Leech Jar', sprite: 'heart', desc: 'Heart symbols heal double.', rarity: 0 },
  kindling: { name: 'Kindling', sprite: 'flame', desc: 'Flame base +2.', rarity: 0 },
  lancet: { name: 'Lancet', sprite: 'bleed', desc: 'Bleed base +1.', rarity: 0 },
  // Rare
  secondWind: { name: 'Second Wind', sprite: 'mult', desc: '+1 Respin each turn.', rarity: 1 },
  barricade: { name: 'Barricade', sprite: 'shield', desc: 'Keep 50% of Block between turns.', rarity: 1 },
  serrated: { name: 'Serrated Edge', sprite: 'dagger', desc: 'Dagger Barrages fully ignore Block.', rarity: 1 },
  bell: { name: 'Jackpot Bell', sprite: 'seven', desc: 'Critical Bursts heal 4 HP.', rarity: 1 },
  midas: { name: 'Midas Edge', sprite: 'coin', desc: 'Gain 1 Gold per Edge consumed.', rarity: 1 },
  sharpMind: { name: 'Sharp Mind', sprite: 'xmult', desc: 'Start each combat with 3 Edge.', rarity: 1 },
  piggyBank: { name: 'Piggy Bank', sprite: 'coin', desc: 'After each combat gain 10% interest on Gold (max 25).', rarity: 1 },
  hemorrhage: { name: 'Hemorrhage', sprite: 'bleed', desc: 'Bleed no longer decays.', rarity: 1 },
  venom: { name: 'Venom Edge', sprite: 'poison', desc: 'Each Dagger Barrage hit applies 1 Poison.', rarity: 1 },
  // Epic
  wildHeart: { name: 'Wild Heart', sprite: 'mult', desc: 'Wilds add +1.0 combo multiplier instead of +0.5.', rarity: 2 },
  fifthReel: { name: 'Extra Reel', sprite: 'reel', desc: 'Adds a reel (max 5).', rarity: 2 },
  goldenGun: { name: 'Golden Gun', sprite: 'coin', desc: 'All damage ×(1 + unspent Gold / 100).', rarity: 2 },
  echo: { name: 'Echo Chamber', sprite: 'seven', desc: 'Up to 2 extra bonus spins per turn from Critical Bursts.', rarity: 2 },
  catalyst: { name: 'Catalyst', sprite: 'poison', desc: 'Poison ticks twice.', rarity: 2 },
  infuser: { name: 'Infuser', sprite: 'infuse', desc: 'Every die you slot permanently adds its symbol to that reel.', rarity: 2 },
  cloverEngine: { name: 'Clover Engine', sprite: 'clover', desc: '3+ Clover chain: +3 Respins and +1 bonus fire this turn.', rarity: 2 },
  executioner: { name: 'Executioner', sprite: 'skull', desc: 'Skull base 7% instead of 4%.', rarity: 2 },
  mirrorShield: { name: 'Mirror Shield', sprite: 'shield', desc: 'Block from the reels is multiplied by MULT.', rarity: 2 },
  // Mythic
  jackpot: { name: 'Rigged Machine', sprite: 'seven', desc: 'Lucky 7 Jackpot triggers from 2 in a row (×2).', rarity: 3 },
  infinityEdge: { name: 'Infinity Edge', sprite: 'dagger', desc: 'Edge never resets.', rarity: 3 },
  crown: { name: 'Gambler\'s Crown', sprite: 'crown', desc: 'All damage ×2.', rarity: 3 },
  philosopher: { name: 'Philosopher\'s Vial', sprite: 'poison', desc: 'Poison and Bleed applied by the reels are ×MULT.', rarity: 3 },
  ascendant: { name: 'Ascendant Star', sprite: 'xmult', desc: 'Every Critical Burst permanently grants ×1.05 MULT for this run.', rarity: 3 },
  blackHole: { name: 'Black Hole', sprite: 'blank', desc: 'Blank symbols become Wilds.', rarity: 3 },
};

export interface ArchetypeDef {
  name: string;
  sprite: string;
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
    name: 'Rogue', sprite: 'rogue', desc: 'Balanced reels and dice. A solid start.', cost: 0, hp: 60, gold: 25,
    dice: [
      [f('atk', 3), f('atk', 4), f('blk', 3), f('blk', 4), f('nudge'), f('gold', 3)],
      [f('atk', 3), f('atk', 5), f('blk', 4), f('lock'), f('poison', 2), f('wild')],
    ],
    reels: [STD_STRIP, STD_STRIP, STD_STRIP],
    relics: [],
  },
  assassin: {
    name: 'Assassin', sprite: 'assassin', desc: 'Daggers & Bleed. Barrages ignore armor. Fragile.', cost: 12, hp: 48, gold: 20,
    dice: [
      [f('atk', 4), f('atk', 5), f('power', 2), f('nudge'), f('bleed', 2), f('blk', 3)],
      [f('atk', 3), f('wild'), f('lock'), f('blk', 4), f('atk', 4), f('nudge')],
    ],
    reels: [
      ['dagger', 'dagger', 'dagger', 'dagger', 'shield', 'shield', 'bleed', 'blank'],
      ['dagger', 'dagger', 'dagger', 'dagger', 'shield', 'coin', 'blank', 'blank'],
      ['dagger', 'dagger', 'dagger', 'shield', 'shield', 'bleed', 'mult', 'blank'],
    ],
    relics: ['serrated'],
  },
  highroller: {
    name: 'High Roller', sprite: 'highroller', desc: 'Four reels, Lucky 7s, coins and respins. Buy your way up.', cost: 25, hp: 55, gold: 60,
    dice: [
      [f('gold', 4), f('atk', 4), f('blk', 4), f('wild'), f('seven'), f('lock')],
      [f('atk', 3), f('atk', 5), f('gold', 3), f('blk', 3), f('clover'), f('nudge')],
    ],
    reels: [
      ['dagger', 'dagger', 'coin', 'seven', 'shield', 'shield', 'mult', 'blank'],
      ['dagger', 'dagger', 'coin', 'coin', 'shield', 'seven', 'clover', 'blank'],
      ['dagger', 'dagger', 'coin', 'shield', 'shield', 'seven', 'blank', 'blank'],
      ['dagger', 'coin', 'coin', 'shield', 'dagger', 'clover', 'blank', 'blank'],
    ],
    relics: ['luckyCoin', 'secondWind'],
  },
  alchemist: {
    name: 'Alchemist', sprite: 'alchemist', desc: 'Poison chains, flames and healing brews. Wins the long game.', cost: 40, hp: 58, gold: 30,
    dice: [
      [f('poison', 3), f('poison', 4), f('heal', 3), f('blk', 4), f('lock'), f('fire', 4)],
      [f('poison', 2), f('blk', 5), f('heal', 4), f('wild'), f('nudge'), f('infuse')],
    ],
    reels: [
      ['poison', 'poison', 'poison', 'shield', 'shield', 'dagger', 'flame', 'blank'],
      ['poison', 'poison', 'poison', 'shield', 'dagger', 'heart', 'mult', 'blank'],
      ['poison', 'poison', 'shield', 'shield', 'dagger', 'flame', 'blank', 'blank'],
    ],
    relics: ['gland'],
  },
};

export const ARCHETYPE_ORDER: ArchetypeId[] = ['rogue', 'assassin', 'highroller', 'alchemist'];

export interface EnemyDef {
  name: string;
  sprite: string;
  tint?: string;
  hp: number;
  intents: Intent[];
}

const atk = (v: number, hits = 1): Intent => ({ type: 'attack', v, hits });
const blk = (v: number): Intent => ({ type: 'block', v });

export const ENEMIES: { normal: EnemyDef[]; elite: EnemyDef[]; boss: EnemyDef[] }[] = [
  {
    normal: [
      { name: 'Slot Rat', sprite: 'rat', hp: 22, intents: [atk(5), atk(3, 2), blk(5)] },
      { name: 'Coin Mimic', sprite: 'mimic', hp: 26, intents: [blk(6), atk(7), { type: 'debuff', debuff: 'jam', v: 1 }] },
      { name: 'Bone Croupier', sprite: 'skullEnemy', hp: 24, intents: [atk(6), { type: 'debuff', debuff: 'weak', v: 2 }, atk(4, 2)] },
      { name: 'Toad Bookie', sprite: 'toad', hp: 28, intents: [{ type: 'debuff', debuff: 'poison', v: 3 }, atk(6), blk(6)] },
    ],
    elite: [{ name: 'Pit Boss', sprite: 'ape', hp: 52, intents: [atk(9), { type: 'charge' }, atk(8), { type: 'attackBlock', v: 6, b: 8 }] }],
    boss: [{ name: 'The House', sprite: 'slotmachine', hp: 85, intents: [{ type: 'attackBlock', v: 8, b: 10 }, { type: 'debuff', debuff: 'jam', v: 2 }, atk(5, 3), { type: 'charge' }, atk(12)] }],
  },
  {
    normal: [
      { name: 'Card Shark', sprite: 'shark', hp: 40, intents: [atk(8), atk(4, 3), blk(9)] },
      { name: 'Dice Golem', sprite: 'golem', hp: 50, intents: [blk(12), atk(12), { type: 'debuff', debuff: 'weak', v: 2 }] },
      { name: 'Venom Dealer', sprite: 'scorpion', hp: 42, intents: [{ type: 'debuff', debuff: 'poison', v: 5 }, atk(9), { type: 'attackBlock', v: 6, b: 6 }] },
    ],
    elite: [{ name: 'Twin Jester', sprite: 'jester', hp: 85, intents: [atk(6, 3), { type: 'debuff', debuff: 'jam', v: 2 }, { type: 'charge' }, atk(12), blk(14)] }],
    boss: [{ name: 'Lady Fortuna', sprite: 'wheel', hp: 150, intents: [atk(7, 3), { type: 'heal', v: 15 }, { type: 'debuff', debuff: 'weak', v: 2 }, { type: 'charge' }, atk(18), blk(18)] }],
  },
  {
    normal: [
      { name: 'Vault Wraith', sprite: 'ghost', hp: 62, intents: [atk(12), { type: 'debuff', debuff: 'jam', v: 2 }, atk(6, 3)] },
      { name: 'Iron Bouncer', sprite: 'robot', hp: 75, intents: [blk(16), { type: 'attackBlock', v: 12, b: 10 }, atk(16)] },
      { name: 'Plague Banker', sprite: 'rat', tint: 'plague', hp: 66, intents: [{ type: 'debuff', debuff: 'poison', v: 7 }, atk(11), { type: 'debuff', debuff: 'weak', v: 2 }] },
    ],
    elite: [{ name: 'Jackpot Hydra', sprite: 'dragon', hp: 130, intents: [atk(7, 4), { type: 'charge' }, atk(15), { type: 'heal', v: 18 }, blk(20)] }],
    boss: [{ name: 'The Dealer Eternal', sprite: 'devil', hp: 240, intents: [{ type: 'attackBlock', v: 14, b: 15 }, { type: 'debuff', debuff: 'jam', v: 3 }, atk(8, 4), { type: 'charge' }, atk(22), { type: 'heal', v: 20 }, { type: 'debuff', debuff: 'poison', v: 6 }] }],
  },
];

export const FLOORS_PER_ACT = 5;
export const STORY_FLOORS = 15;

/** Endless blights: a new one is added at the start of every Endless loop (stacking). */
export const BLIGHTS: Record<string, { name: string; desc: string }> = {
  plated: { name: 'Plated', desc: 'Enemies start combat with Block = 12% max HP per stack.' },
  regen: { name: 'Regenerating', desc: 'Enemies heal 3% max HP per stack every turn.' },
  jammer: { name: 'Jammer', desc: 'Each combat adds 1 Blank per stack to two reels.' },
  enraged: { name: 'Enraged', desc: 'Enemy damage +20% per stack.' },
  frenzied: { name: 'Frenzied', desc: 'Multi-hit attacks gain +1 hit per stack.' },
  cursed: { name: 'Cursed', desc: 'Start each combat with 1 Weak per stack.' },
};

export const PACK_TIERS = [
  { name: 'Bronze', cost: 0 },
  { name: 'Silver', cost: 20 },
  { name: 'Gold', cost: 45 },
];

/** Face draft pools per tier (cumulative). */
export const FACE_POOL: Face[][] = [
  [f('atk', 4), f('atk', 5), f('blk', 4), f('blk', 5), f('gold', 4), f('poison', 3), f('nudge'), f('lock'), f('heal', 3), f('bleed', 3), f('fire', 4), f('power', 2), f('clover'), f('reroll')],
  [f('atk', 6), f('blk', 7), f('wild'), f('poison', 5), f('heal', 5), f('xmult', 25), f('gem', 5), f('seven'), f('skull', 3), f('infuse'), f('power', 3)],
  [f('atk', 8), f('blk', 9), f('xmult', 50), f('poison', 7), f('skull', 5), f('power', 5), f('infuse')],
];

export const SYMBOL_POOL: Sym[][] = [
  ['dagger', 'shield', 'coin', 'poison', 'bleed', 'flame', 'heart', 'clover'],
  ['mult', 'gem', 'seven', 'skull'],
  ['mult', 'gem', 'seven'],
];

export const META_UPGRADES = {
  vitalityCost: (lvl: number) => 8 + lvl * 6,
  vitalityMax: 5,
};
