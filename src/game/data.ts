import type { ArchetypeId, Face, FaceKind, Intent, Sym } from './types';

export const RARITY = ['Gewöhnlich', 'Selten', 'Episch', 'Mythisch'] as const;
export const RARITY_COLOR = ['#c2c3c7', '#2ce8f5', '#c050ff', '#feae34'];

export const SYMBOLS: Record<Sym, { name: string; color: string; desc: string }> = {
  dagger: { name: 'Dolch', color: '#e43b44', desc: 'Treffer 3 (+Kraft). Baut Schärfe auf. 2+ in Reihe: Dolchhagel — Mehrfachtreffer, 50% durchdringend.' },
  shield: { name: 'Schild', color: '#2ce8f5', desc: '+3 Block pro Symbol. Ketten multiplizieren.' },
  coin: { name: 'Münze', color: '#feae34', desc: '+2 Gold pro Symbol. Ketten multiplizieren.' },
  poison: { name: 'Gift', color: '#b6f05a', desc: '2 Gift pro Symbol. Wirkt in jedem Gegnerzug.' },
  mult: { name: 'Joker', color: '#c050ff', desc: 'Joker: verbindet Nachbarketten, +0.5 Kombo-Multiplikator.' },
  blank: { name: 'Niete', color: '#5a5a6e', desc: 'Totes Symbol. Unterbricht Ketten.' },
  bleed: { name: 'Blut', color: '#9e2835', desc: '2 Blutung: jeder Dolchtreffer macht +Blutung. Sinkt um 1/Zug.' },
  flame: { name: 'Flamme', color: '#f77622', desc: '3 echter Schaden pro Symbol (ignoriert Block), ×MULTI.' },
  heart: { name: 'Herz', color: '#ff6b97', desc: 'Heilt 2 pro Symbol. Ketten multiplizieren.' },
  gem: { name: 'Juwel', color: '#63c74d', desc: 'ECHTER MULTIPLIKATOR: ×(1 + 0.25 pro Juwel × Kombo) auf allen Schaden dieser Auslösung. +1 Gold.' },
  skull: { name: 'Schädel', color: '#e8e8e8', desc: 'Hinrichtung: 4% der MAX-LP des Gegners pro Symbol, ×MULTI. Skaliert im Endlosmodus.' },
  clover: { name: 'Klee', color: '#3e8948', desc: '+1 Nachdreh und +1 Stups pro Symbol. Treibstoff für Dreh-Engines.' },
  seven: { name: 'Glücks-7', color: '#fee761', desc: '3 in Reihe: JACKPOT ×3 MULTI (4: ×5, 5: ×7). Sonst je 7 Gold.' },
};

export const SYMBOL_BASE: Record<Sym, number> = {
  dagger: 3, shield: 3, coin: 2, poison: 2, mult: 0, blank: 0, bleed: 2, flame: 3, heart: 2, gem: 0.25, skull: 4, clover: 1, seven: 7,
};

export const FACE_INFO: Record<FaceKind, { sprite: string; label: string; slot: Sym | null; desc: string }> = {
  atk: { sprite: 'dagger', label: 'ANG', slot: 'dagger', desc: 'N Schaden (×MULTI). Walze: Dolch.' },
  blk: { sprite: 'shield', label: 'BLK', slot: 'shield', desc: '+N Block. Walze: Schild.' },
  gold: { sprite: 'coin', label: 'GOLD', slot: 'coin', desc: '+N Gold. Walze: Münze.' },
  poison: { sprite: 'poison', label: 'GIFT', slot: 'poison', desc: 'N Gift. Walze: Gift.' },
  wild: { sprite: 'mult', label: 'JOKER', slot: 'mult', desc: '+1 Nachdreh. Walze: Joker.' },
  nudge: { sprite: 'arrows', label: 'STUPS', slot: null, desc: '+1 Stups-Ladung.' },
  lock: { sprite: 'lock', label: 'HALT', slot: null, desc: '+1 Halte-Ladung.' },
  heal: { sprite: 'heart', label: 'HEIL', slot: 'heart', desc: 'Heilt N. Walze: Herz.' },
  blank: { sprite: 'blank', label: '—', slot: null, desc: 'Nichts.' },
  xmult: { sprite: 'xmult', label: 'xMULTI', slot: null, desc: 'Diesen Zug aller Schaden ×(1+N%). Stapelt multiplikativ.' },
  power: { sprite: 'fist', label: 'KRAFT', slot: null, desc: '+N Kraft in diesem Kampf: fester Bonus auf jeden Dolchtreffer.' },
  bleed: { sprite: 'bleed', label: 'BLUT', slot: 'bleed', desc: 'N Blutung. Walze: Blut.' },
  fire: { sprite: 'flame', label: 'FEUER', slot: 'flame', desc: 'N echter Schaden (×MULTI). Walze: Flamme.' },
  gem: { sprite: 'gem', label: 'JUWEL', slot: 'gem', desc: '+N Gold. Walze: Juwel (echter Multiplikator).' },
  skull: { sprite: 'skull', label: 'EXEK', slot: 'skull', desc: 'N% der max. LP des Gegners. Walze: Schädel.' },
  clover: { sprite: 'clover', label: 'GLÜCK', slot: 'clover', desc: '+1 Nachdreh, +1 Stups. Walze: Klee.' },
  seven: { sprite: 'seven', label: '777', slot: 'seven', desc: '+7 Gold. Walze: Glücks-7.' },
  infuse: { sprite: 'infuse', label: 'INFUS', slot: 'gem', desc: 'Nutzen: entfernt dauerhaft eine Niete von einer Walze. Walze: erzwingt Juwel UND fügt es der Walze dauerhaft hinzu.' },
  reroll: { sprite: 'die', label: 'NEUWURF', slot: null, desc: 'Wirft alle anderen ungenutzten Würfel neu.' },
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
  whetstone: { name: 'Wetzstein', sprite: 'dagger', desc: 'Dolch-Grundschaden +1.', rarity: 0 },
  rivet: { name: 'Eisenniete', sprite: 'shield', desc: 'Schild-Grundwert +1.', rarity: 0 },
  luckyCoin: { name: 'Glücksmünze', sprite: 'coin', desc: 'Münzketten geben +50% Gold.', rarity: 0 },
  gland: { name: 'Giftdrüse', sprite: 'poison', desc: 'Gift-Grundwert +1.', rarity: 0 },
  gear: { name: 'Ersatzzahnrad', sprite: 'arrows', desc: '+1 Stups pro Zug.', rarity: 0 },
  clamp: { name: 'Klemme', sprite: 'lock', desc: '+1 Halten pro Zug.', rarity: 0 },
  loaded: { name: 'Gezinkter Würfel', sprite: 'die', desc: 'Angriffsseiten machen +2, wenn direkt genutzt.', rarity: 0 },
  leech: { name: 'Egelglas', sprite: 'heart', desc: 'Herzsymbole heilen doppelt.', rarity: 0 },
  kindling: { name: 'Zunder', sprite: 'flame', desc: 'Flammen-Grundwert +2.', rarity: 0 },
  lancet: { name: 'Lanzette', sprite: 'bleed', desc: 'Blutungs-Grundwert +1.', rarity: 0 },
  // Rare
  secondWind: { name: 'Zweiter Atem', sprite: 'mult', desc: '+1 Nachdreh pro Zug.', rarity: 1 },
  barricade: { name: 'Barrikade', sprite: 'shield', desc: 'Behält 50% des Blocks zwischen Zügen.', rarity: 1 },
  serrated: { name: 'Sägeklinge', sprite: 'dagger', desc: 'Dolchhagel ignoriert Block vollständig.', rarity: 1 },
  bell: { name: 'Jackpot-Glocke', sprite: 'seven', desc: 'Kritische Ausbrüche heilen 4 LP.', rarity: 1 },
  midas: { name: 'Midas-Schneide', sprite: 'coin', desc: '+1 Gold pro verbrauchter Schärfe.', rarity: 1 },
  sharpMind: { name: 'Scharfer Geist', sprite: 'xmult', desc: 'Jeder Kampf beginnt mit 3 Schärfe.', rarity: 1 },
  piggyBank: { name: 'Sparschwein', sprite: 'coin', desc: 'Nach jedem Kampf 10% Zinsen auf Gold (max. 25).', rarity: 1 },
  hemorrhage: { name: 'Blutsturz', sprite: 'bleed', desc: 'Blutung sinkt nicht mehr.', rarity: 1 },
  venom: { name: 'Giftklinge', sprite: 'poison', desc: 'Jeder Dolchhagel-Treffer gibt 1 Gift.', rarity: 1 },
  // Epic
  wildHeart: { name: 'Wildes Herz', sprite: 'mult', desc: 'Joker geben +1.0 Kombo-Multiplikator statt +0.5.', rarity: 2 },
  fifthReel: { name: 'Extra-Walze', sprite: 'reel', desc: 'Fügt eine Walze hinzu (max. 5).', rarity: 2 },
  goldenGun: { name: 'Goldene Kanone', sprite: 'coin', desc: 'Aller Schaden ×(1 + ungenutztes Gold / 100).', rarity: 2 },
  echo: { name: 'Echokammer', sprite: 'seven', desc: 'Bis zu 2 zusätzliche Bonusdrehs pro Zug durch Kritische Ausbrüche.', rarity: 2 },
  catalyst: { name: 'Katalysator', sprite: 'poison', desc: 'Gift wirkt doppelt.', rarity: 2 },
  infuser: { name: 'Infusor', sprite: 'infuse', desc: 'Jeder eingesetzte Würfel fügt sein Symbol dauerhaft der Walze hinzu.', rarity: 2 },
  cloverEngine: { name: 'Klee-Motor', sprite: 'clover', desc: '3+ Klee-Kette: +3 Nachdrehs und +1 Bonus-Auslösung diesen Zug.', rarity: 2 },
  executioner: { name: 'Henker', sprite: 'skull', desc: 'Schädel-Grundwert 7% statt 4%.', rarity: 2 },
  mirrorShield: { name: 'Spiegelschild', sprite: 'shield', desc: 'Block von den Walzen wird mit MULTI multipliziert.', rarity: 2 },
  // Mythic
  jackpot: { name: 'Manipulierter Automat', sprite: 'seven', desc: 'Glücks-7-Jackpot schon ab 2 in Reihe (×2).', rarity: 3 },
  infinityEdge: { name: 'Unendliche Schneide', sprite: 'dagger', desc: 'Schärfe wird nie zurückgesetzt.', rarity: 3 },
  crown: { name: 'Spielerkrone', sprite: 'crown', desc: 'Aller Schaden ×2.', rarity: 3 },
  philosopher: { name: 'Phiole der Weisen', sprite: 'poison', desc: 'Gift und Blutung von den Walzen sind ×MULTI.', rarity: 3 },
  ascendant: { name: 'Aufsteigender Stern', sprite: 'xmult', desc: 'Jeder Kritische Ausbruch gibt dauerhaft ×1.05 MULTI für diesen Lauf.', rarity: 3 },
  blackHole: { name: 'Schwarzes Loch', sprite: 'blank', desc: 'Nieten werden zu Jokern.', rarity: 3 },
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
    name: 'Schurke', sprite: 'rogue', desc: 'Ausgewogene Walzen und Würfel. Solider Start.', cost: 0, hp: 60, gold: 25,
    dice: [
      [f('atk', 3), f('atk', 4), f('blk', 3), f('blk', 4), f('nudge'), f('gold', 3)],
      [f('atk', 3), f('atk', 5), f('blk', 4), f('lock'), f('poison', 2), f('wild')],
    ],
    reels: [STD_STRIP, STD_STRIP, STD_STRIP],
    relics: [],
  },
  assassin: {
    name: 'Assassine', sprite: 'assassin', desc: 'Dolche und Blutung. Hagel ignoriert Rüstung. Zerbrechlich.', cost: 12, hp: 48, gold: 20,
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
    name: 'Zocker', sprite: 'highroller', desc: 'Vier Walzen, Glücks-7en, Münzen und Nachdrehs. Kauf dich nach oben.', cost: 25, hp: 55, gold: 60,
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
    name: 'Alchemist', sprite: 'alchemist', desc: 'Giftketten, Flammen und Heiltränke. Gewinnt auf lange Sicht.', cost: 40, hp: 58, gold: 30,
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
      { name: 'Walzenratte', sprite: 'rat', hp: 22, intents: [atk(5), atk(3, 2), blk(5)] },
      { name: 'Münz-Mimik', sprite: 'mimic', hp: 26, intents: [blk(6), atk(7), { type: 'debuff', debuff: 'jam', v: 1 }] },
      { name: 'Knochen-Croupier', sprite: 'skullEnemy', hp: 24, intents: [atk(6), { type: 'debuff', debuff: 'weak', v: 2 }, atk(4, 2)] },
      { name: 'Kröten-Buchmacher', sprite: 'toad', hp: 28, intents: [{ type: 'debuff', debuff: 'poison', v: 3 }, atk(6), blk(6)] },
    ],
    elite: [{ name: 'Saalchef', sprite: 'ape', hp: 52, intents: [atk(9), { type: 'charge' }, atk(8), { type: 'attackBlock', v: 6, b: 8 }] }],
    boss: [{ name: 'Die Bank', sprite: 'slotmachine', hp: 85, intents: [{ type: 'attackBlock', v: 8, b: 10 }, { type: 'debuff', debuff: 'jam', v: 2 }, atk(5, 3), { type: 'charge' }, atk(12)] }],
  },
  {
    normal: [
      { name: 'Kartenhai', sprite: 'shark', hp: 40, intents: [atk(8), atk(4, 3), blk(9)] },
      { name: 'Würfelgolem', sprite: 'golem', hp: 50, intents: [blk(12), atk(12), { type: 'debuff', debuff: 'weak', v: 2 }] },
      { name: 'Giftgeber', sprite: 'scorpion', hp: 42, intents: [{ type: 'debuff', debuff: 'poison', v: 5 }, atk(9), { type: 'attackBlock', v: 6, b: 6 }] },
    ],
    elite: [{ name: 'Zwillingsnarr', sprite: 'jester', hp: 85, intents: [atk(6, 3), { type: 'debuff', debuff: 'jam', v: 2 }, { type: 'charge' }, atk(12), blk(14)] }],
    boss: [{ name: 'Lady Fortuna', sprite: 'wheel', hp: 150, intents: [atk(7, 3), { type: 'heal', v: 15 }, { type: 'debuff', debuff: 'weak', v: 2 }, { type: 'charge' }, atk(18), blk(18)] }],
  },
  {
    normal: [
      { name: 'Tresorgeist', sprite: 'ghost', hp: 62, intents: [atk(12), { type: 'debuff', debuff: 'jam', v: 2 }, atk(6, 3)] },
      { name: 'Eisen-Türsteher', sprite: 'robot', hp: 75, intents: [blk(16), { type: 'attackBlock', v: 12, b: 10 }, atk(16)] },
      { name: 'Pestbankier', sprite: 'rat', tint: 'plague', hp: 66, intents: [{ type: 'debuff', debuff: 'poison', v: 7 }, atk(11), { type: 'debuff', debuff: 'weak', v: 2 }] },
    ],
    elite: [{ name: 'Jackpot-Hydra', sprite: 'dragon', hp: 130, intents: [atk(7, 4), { type: 'charge' }, atk(15), { type: 'heal', v: 18 }, blk(20)] }],
    boss: [{ name: 'Der Ewige Geber', sprite: 'devil', hp: 240, intents: [{ type: 'attackBlock', v: 14, b: 15 }, { type: 'debuff', debuff: 'jam', v: 3 }, atk(8, 4), { type: 'charge' }, atk(22), { type: 'heal', v: 20 }, { type: 'debuff', debuff: 'poison', v: 6 }] }],
  },
];

export const FLOORS_PER_ACT = 5;
export const STORY_FLOORS = 15;

/** Endless blights: a new one is added at the start of every Endless loop (stacking). */
export const BLIGHTS: Record<string, { name: string; desc: string }> = {
  plated: { name: 'Gepanzert', desc: 'Gegner starten mit Block = 12% max. LP pro Stufe.' },
  regen: { name: 'Regeneration', desc: 'Gegner heilen 3% max. LP pro Stufe und Zug.' },
  jammer: { name: 'Störsender', desc: 'Jeder Kampf fügt zwei Walzen 1 Niete pro Stufe hinzu.' },
  enraged: { name: 'Wütend', desc: 'Gegnerschaden +20% pro Stufe.' },
  frenzied: { name: 'Rasend', desc: 'Mehrfachangriffe +1 Treffer pro Stufe.' },
  cursed: { name: 'Verflucht', desc: 'Jeder Kampf beginnt mit 1 Schwäche pro Stufe.' },
};

export const PACK_TIERS = [
  { name: 'Bronze', cost: 0 },
  { name: 'Silber', cost: 20 },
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
