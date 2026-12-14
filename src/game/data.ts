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
  bomb: { name: 'Bombe', color: '#8b8b9b', desc: '6 echter Schaden pro Symbol ×MULTI. Kostet dich 1 LP pro Bombe.' },
  bolt: { name: 'Blitz', color: '#fee761', desc: 'Je Symbol ein Blitztreffer à 4 (×Kombo, ×MULTI), durchdringt Block komplett.' },
  star: { name: 'Stern', color: '#feae34', desc: '+1 Kraft pro Symbol für den ganzen Kampf (3+: +1 extra).' },
  moon: { name: 'Mond', color: '#fee761', desc: '+2 Block und 1 Heilung pro Symbol. Ketten multiplizieren.' },
  ice: { name: 'Eis', color: '#2ce8f5', desc: '+1 Frost pro Symbol: Gegner macht −10% Schaden je Frost (max. −60%). Sinkt um 1/Zug.' },
  key: { name: 'Schlüssel', color: '#feae34', desc: '+1 Halten pro Symbol. 3+: zusätzlich +2 Nachdrehs.' },
  vortex: { name: 'Strudel', color: '#c050ff', desc: 'Multipliziert Gift und Blutung am Gegner: 1 = ×1.5, 2 = ×2, 3+ = ×3.' },
  eye: { name: 'Auge', color: '#0099db', desc: '+1 Schärfe pro Symbol (×Kombo). Füttert den Dolchhagel.' },
  tiara: { name: 'Tiara', color: '#ff6b97', desc: '+5 Gold pro Symbol (×Kombo). 3+: Gold dieser Auslösung ×2.' },
  bell: { name: 'Glocke', color: '#feae34', desc: '2 echter Schaden pro verschiedenem Symbol auf der Linie, je Glocke (×Kombo, ×MULTI).' },
};

export const SYMBOL_BASE: Record<Sym, number> = {
  dagger: 3, shield: 3, coin: 2, poison: 2, mult: 0, blank: 0, bleed: 2, flame: 3, heart: 2, gem: 0.25, skull: 4, clover: 1, seven: 7,
  bomb: 6, bolt: 4, star: 1, moon: 2, ice: 1, key: 1, vortex: 0, eye: 1, tiara: 5, bell: 2,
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
  bomb: { sprite: 'bomb', label: 'BOMBE', slot: 'bomb', desc: 'N echter Schaden (×MULTI), 1 Selbstschaden. Walze: Bombe.' },
  bolt: { sprite: 'bolt', label: 'BLITZ', slot: 'bolt', desc: '2 Treffer à N, voll durchdringend (×MULTI). Walze: Blitz.' },
  star: { sprite: 'star', label: 'STERN', slot: 'star', desc: '+1 Kraft und Zug-MULTI +N%. Walze: Stern.' },
  moon: { sprite: 'moon', label: 'MOND', slot: 'moon', desc: '+N Block und halb so viel Heilung. Walze: Mond.' },
  ice: { sprite: 'ice', label: 'EIS', slot: 'ice', desc: '+N Frost auf den Gegner. Walze: Eis.' },
  key: { sprite: 'key', label: 'SCHLÜSSEL', slot: 'key', desc: '+1 Halten, +1 Nachdreh. Walze: Schlüssel.' },
  vortex: { sprite: 'vortex', label: 'STRUDEL', slot: 'vortex', desc: 'Gift und Blutung am Gegner ×1.5. Walze: Strudel.' },
  eye: { sprite: 'eye', label: 'AUGE', slot: 'eye', desc: '+N Schärfe. Walze: Auge.' },
  tiara: { sprite: 'tiara', label: 'TIARA', slot: 'tiara', desc: '+N Gold, doppelt ab 100 Gold. Walze: Tiara.' },
  bell: { sprite: 'bell', label: 'GLOCKE', slot: 'bell', desc: 'N Schaden pro verschiedenem Symbol auf den Walzen (×MULTI). Walze: Glocke.' },
  bash: { sprite: 'shield', label: 'SCHILDSCHLAG', slot: null, desc: 'Schaden = dein aktueller Block (×MULTI).' },
};

export const f = (kind: FaceKind, v = 0): Face => ({ kind, v });

export interface RelicDef {
  name: string;
  sprite: string;
  desc: string;
  rarity: 0 | 1 | 2 | 3;
  evo?: boolean; // nur durch Evolution erhältlich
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
  // ---- Erweiterung
  fuse: { name: 'Lunte', sprite: 'bomb', desc: 'Bomben-Grundwert +3.', rarity: 0 },
  copperWire: { name: 'Kupferdraht', sprite: 'bolt', desc: 'Blitz-Grundwert +2.', rarity: 0 },
  starChart: { name: 'Sternkarte', sprite: 'star', desc: 'Sterne geben +1 zusätzliche Kraft pro Kette.', rarity: 0 },
  nightcap: { name: 'Schlafmütze', sprite: 'moon', desc: 'Mond heilt doppelt.', rarity: 0 },
  frostCharm: { name: 'Frostamulett', sprite: 'ice', desc: 'Eis gibt +1 Frost zusätzlich pro Kette.', rarity: 0 },
  keyring: { name: 'Schlüsselbund', sprite: 'key', desc: 'Schlüssel geben zusätzlich +1 Stups pro Symbol.', rarity: 0 },
  blastShield: { name: 'Sprengschild', sprite: 'shield', desc: 'Bomben verursachen keinen Selbstschaden mehr.', rarity: 1 },
  thirdEye: { name: 'Drittes Auge', sprite: 'eye', desc: 'Augen geben doppelte Schärfe.', rarity: 1 },
  stormRod: { name: 'Sturmstab', sprite: 'bolt', desc: 'Jede Blitzkette trifft 2× zusätzlich.', rarity: 1 },
  crownVault: { name: 'Kronschatz', sprite: 'tiara', desc: 'Tiara-Gold +100%.', rarity: 1 },
  bellRope: { name: 'Glockenseil', sprite: 'bell', desc: 'Glocke: 4 statt 2 Schaden pro verschiedenem Symbol.', rarity: 1 },
  glacier: { name: 'Gletscher', sprite: 'ice', desc: 'Frost am Gegner sinkt nicht mehr.', rarity: 2 },
  maelstrom: { name: 'Mahlstrom', sprite: 'vortex', desc: 'Strudel zählt wie eine Kette mit 1 Symbol mehr.', rarity: 2 },
  warChest: { name: 'Kriegskasse', sprite: 'coin', desc: 'Jeder Kampf beginnt mit Block = 20% deines Golds (max. 50).', rarity: 2 },
  thornMail: { name: 'Dornenpanzer', sprite: 'shield', desc: 'Geblockter Schaden trifft den Gegner zu 50% zurück.', rarity: 2 },
  supernova: { name: 'Supernova', sprite: 'bomb', desc: 'Bomben-Ketten ab 3 verdreifachen den MULTI dieser Auslösung.', rarity: 3 },
  eclipse: { name: 'Finsternis', sprite: 'moon', desc: 'Block aus Mond-Symbolen trifft den Gegner zusätzlich als echter Schaden.', rarity: 3 },
  chronos: { name: 'Chronos-Uhr', sprite: 'arrows', desc: '+1 Bonus-Auslösung und +1 Nachdreh in jedem Zug.', rarity: 3 },
  // ---- Evolutionen
  starBomb: { name: 'Sternenbombe', sprite: 'bomb', desc: 'Bomben: 15 echter Schaden, kein Selbstschaden, jede Bombenkette ×3 MULTI.', rarity: 3, evo: true },
  skyCutter: { name: 'Himmelsschneider', sprite: 'dagger', desc: 'Dolchhagel +3 Treffer, 100% durchdringend, verbraucht nur 50% Schärfe.', rarity: 3, evo: true },
  basiliskHeart: { name: 'Basilisken-Herz', sprite: 'poison', desc: 'Gift sinkt nie und tickt zusätzlich ×1.5 (inkl. Drüse + Katalysator).', rarity: 3, evo: true },
  platinum7: { name: 'Platin-7', sprite: 'seven', desc: 'Jackpots mindestens ×5 MULTI (+2 Stufen) und +25 Gold.', rarity: 3, evo: true },
  eternalWinter: { name: 'Ewiger Winter', sprite: 'ice', desc: 'Frost bis 9 stapelbar; bei 9 Frost wird ein Gegner unter 20% LP hingerichtet.', rarity: 3, evo: true },
  bloodChalice: { name: 'Blutkelch', sprite: 'heart', desc: 'Überheilung wird zu Block, der den ganzen Kampf bestehen bleibt.', rarity: 3, evo: true },
  galaxyAtlas: { name: 'Galaxien-Atlas', sprite: 'star', desc: 'Jeder Kampf beginnt mit 50% der Kraft am Ende des letzten Kampfes.', rarity: 3, evo: true },
  perpetuum: { name: 'Perpetuum Mobile', sprite: 'arrows', desc: '+2 Nachdreh, +2 Stups und +2 Halten in jedem Zug.', rarity: 3, evo: true },
  singularityCore: { name: 'Singularitäts-Kern', sprite: 'blank', desc: 'Jeder Dreh ohne Niete auf der Linie: Zug-MULTI +×0.5.', rarity: 3, evo: true },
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
  paladin: {
    name: 'Paladin', sprite: 'rogue@holy', desc: 'Schilde, Herzen und Mondlicht. Hält alles aus, schlägt mit Schildschlag zurück.', cost: 15, hp: 70, gold: 25,
    dice: [
      [f('blk', 5), f('blk', 6), f('bash'), f('heal', 3), f('moon', 4), f('atk', 4)],
      [f('atk', 4), f('blk', 4), f('moon', 3), f('lock'), f('bash'), f('heal', 3)],
    ],
    reels: [
      ['shield', 'shield', 'shield', 'moon', 'dagger', 'dagger', 'heart', 'blank'],
      ['shield', 'shield', 'moon', 'moon', 'dagger', 'heart', 'coin', 'blank'],
      ['shield', 'shield', 'shield', 'dagger', 'dagger', 'moon', 'blank', 'blank'],
    ],
    relics: ['rivet'],
  },
  pyro: {
    name: 'Pyromantin', sprite: 'alchemist@blood', desc: 'Flammen und Bomben. Echter Schaden, aber jede Explosion kostet LP.', cost: 20, hp: 62, gold: 25,
    dice: [
      [f('fire', 4), f('fire', 5), f('bomb', 6), f('blk', 4), f('nudge'), f('heal', 3)],
      [f('bomb', 5), f('fire', 4), f('blk', 5), f('lock'), f('wild'), f('atk', 3)],
    ],
    reels: [
      ['flame', 'flame', 'flame', 'bomb', 'shield', 'shield', 'heart', 'blank'],
      ['flame', 'flame', 'bomb', 'bomb', 'shield', 'dagger', 'blank', 'blank'],
      ['flame', 'flame', 'flame', 'shield', 'shield', 'bomb', 'mult', 'blank'],
    ],
    relics: ['kindling'],
  },
  stormcaller: {
    name: 'Sturmrufer', sprite: 'assassin@frost', desc: 'Blitz und Eis. Durchdringt jeden Block, friert Gegner ein.', cost: 30, hp: 54, gold: 25,
    dice: [
      [f('bolt', 4), f('bolt', 5), f('ice', 2), f('blk', 4), f('nudge'), f('atk', 4)],
      [f('ice', 3), f('bolt', 4), f('blk', 5), f('lock'), f('wild'), f('nudge')],
    ],
    reels: [
      ['bolt', 'bolt', 'bolt', 'ice', 'shield', 'shield', 'dagger', 'blank'],
      ['bolt', 'bolt', 'ice', 'ice', 'shield', 'dagger', 'blank', 'blank'],
      ['bolt', 'bolt', 'bolt', 'shield', 'shield', 'ice', 'mult', 'blank'],
    ],
    relics: ['copperWire'],
  },
  astronomer: {
    name: 'Astronomin', sprite: 'alchemist@shadow', desc: 'Sterne bauen Kraft auf, Monde schützen. Wird mit jedem Zug stärker.', cost: 35, hp: 56, gold: 30,
    dice: [
      [f('star', 10), f('star', 10), f('moon', 4), f('atk', 4), f('nudge'), f('blk', 4)],
      [f('atk', 3), f('atk', 5), f('moon', 3), f('lock'), f('star', 15), f('wild')],
    ],
    reels: [
      ['star', 'star', 'dagger', 'dagger', 'dagger', 'moon', 'shield', 'blank'],
      ['star', 'dagger', 'dagger', 'moon', 'moon', 'shield', 'blank', 'blank'],
      ['star', 'star', 'dagger', 'dagger', 'shield', 'shield', 'moon', 'blank'],
    ],
    relics: ['starChart'],
  },
  jeweler: {
    name: 'Juwelierin', sprite: 'highroller@gilded', desc: 'Juwelen und Tiaras: echte Multiplikatoren und Goldregen.', cost: 45, hp: 52, gold: 50,
    dice: [
      [f('gem', 5), f('tiara', 6), f('atk', 4), f('blk', 4), f('lock'), f('xmult', 25)],
      [f('atk', 4), f('atk', 5), f('gem', 4), f('blk', 4), f('tiara', 5), f('nudge')],
    ],
    reels: [
      ['dagger', 'dagger', 'dagger', 'gem', 'tiara', 'shield', 'shield', 'blank'],
      ['dagger', 'dagger', 'gem', 'gem', 'tiara', 'shield', 'blank', 'blank'],
      ['dagger', 'dagger', 'dagger', 'gem', 'shield', 'tiara', 'coin', 'blank'],
    ],
    relics: ['crownVault'],
  },
  bellringer: {
    name: 'Glöckner', sprite: 'rogue@shadow', desc: 'Je bunter die Walzen, desto lauter die Glocke. Lebt von Vielfalt.', cost: 50, hp: 60, gold: 30,
    dice: [
      [f('bell', 2), f('bell', 3), f('atk', 4), f('blk', 5), f('nudge'), f('gold', 4)],
      [f('atk', 4), f('blk', 4), f('bell', 2), f('lock'), f('wild'), f('poison', 3)],
    ],
    reels: [
      ['bell', 'bell', 'dagger', 'shield', 'coin', 'poison', 'flame', 'heart'],
      ['bell', 'dagger', 'dagger', 'shield', 'coin', 'gem', 'ice', 'blank'],
      ['bell', 'bell', 'dagger', 'shield', 'moon', 'star', 'clover', 'blank'],
    ],
    relics: ['bellRope'],
  },
  locksmith: {
    name: 'Schlosser', sprite: 'highroller@shadow', desc: 'Schlüssel und Klee: hält, stupst und dreht, bis die Linie perfekt ist.', cost: 55, hp: 58, gold: 35,
    dice: [
      [f('key'), f('key'), f('atk', 5), f('blk', 4), f('nudge'), f('clover')],
      [f('atk', 4), f('atk', 6), f('blk', 5), f('lock'), f('nudge'), f('key')],
    ],
    reels: [
      ['dagger', 'dagger', 'dagger', 'key', 'shield', 'shield', 'clover', 'blank'],
      ['dagger', 'dagger', 'key', 'shield', 'shield', 'clover', 'blank', 'blank'],
      ['dagger', 'dagger', 'dagger', 'key', 'shield', 'coin', 'blank', 'blank'],
      ['dagger', 'dagger', 'shield', 'shield', 'key', 'clover', 'blank', 'blank'],
    ],
    relics: ['keyring', 'clamp'],
  },
  necro: {
    name: 'Totenbeschwörer', sprite: 'assassin@plague', desc: 'Schädel, Gift und Strudel: verwandelt Statuseffekte in Hinrichtungen.', cost: 65, hp: 55, gold: 25,
    dice: [
      [f('poison', 4), f('skull', 3), f('vortex'), f('blk', 4), f('nudge'), f('bleed', 3)],
      [f('poison', 3), f('blk', 5), f('skull', 2), f('lock'), f('vortex'), f('heal', 3)],
    ],
    reels: [
      ['poison', 'poison', 'poison', 'skull', 'shield', 'shield', 'vortex', 'blank'],
      ['poison', 'poison', 'skull', 'vortex', 'shield', 'bleed', 'blank', 'blank'],
      ['poison', 'poison', 'poison', 'shield', 'shield', 'skull', 'bleed', 'blank'],
    ],
    relics: ['venom'],
  },
  bomber: {
    name: 'Sprengmeister', sprite: 'rogue@blood', desc: 'Bomben und Blitze. Riskant, laut und tödlich.', cost: 75, hp: 66, gold: 30,
    dice: [
      [f('bomb', 6), f('bomb', 8), f('bolt', 4), f('blk', 5), f('heal', 4), f('nudge')],
      [f('bolt', 5), f('bomb', 6), f('blk', 4), f('lock'), f('wild'), f('heal', 3)],
    ],
    reels: [
      ['bomb', 'bomb', 'bomb', 'bolt', 'shield', 'shield', 'heart', 'blank'],
      ['bomb', 'bomb', 'bolt', 'bolt', 'shield', 'heart', 'blank', 'blank'],
      ['bomb', 'bomb', 'bomb', 'shield', 'shield', 'bolt', 'mult', 'blank'],
    ],
    relics: ['fuse'],
  },
  seer: {
    name: 'Seherin', sprite: 'assassin@gilded', desc: 'Augen schärfen die Klinge: riesige Dolchhagel, wenige Züge.', cost: 90, hp: 50, gold: 30,
    dice: [
      [f('eye', 2), f('eye', 3), f('atk', 5), f('blk', 4), f('nudge'), f('power', 2)],
      [f('atk', 4), f('atk', 6), f('eye', 2), f('lock'), f('wild'), f('blk', 4)],
    ],
    reels: [
      ['dagger', 'dagger', 'dagger', 'eye', 'eye', 'shield', 'shield', 'blank'],
      ['dagger', 'dagger', 'dagger', 'eye', 'shield', 'shield', 'blank', 'blank'],
      ['dagger', 'dagger', 'eye', 'eye', 'shield', 'mult', 'blank', 'blank'],
    ],
    relics: ['thirdEye'],
  },
};

export const ARCHETYPE_ORDER: ArchetypeId[] = [
  'rogue', 'assassin', 'paladin', 'pyro', 'highroller', 'stormcaller', 'astronomer', 'alchemist', 'jeweler', 'bellringer', 'locksmith', 'necro', 'bomber', 'seer',
];

export interface EnemyDef {
  name: string;
  sprite: string;
  tint?: string;
  hp: number;
  intents: Intent[];
}

const atk = (v: number, hits = 1): Intent => ({ type: 'attack', v, hits });
const blk = (v: number): Intent => ({ type: 'block', v });
const steal = (v: number): Intent => ({ type: 'steal', v });

export const ENEMIES: { normal: EnemyDef[]; elite: EnemyDef[]; boss: EnemyDef[] }[] = [
  {
    normal: [
      { name: 'Walzenratte', sprite: 'rat', hp: 22, intents: [atk(5), atk(3, 2), blk(5)] },
      { name: 'Münz-Mimik', sprite: 'mimic', hp: 26, intents: [blk(6), atk(7), { type: 'debuff', debuff: 'jam', v: 1 }] },
      { name: 'Knochen-Croupier', sprite: 'skullEnemy', hp: 24, intents: [atk(6), { type: 'debuff', debuff: 'weak', v: 2 }, atk(4, 2)] },
      { name: 'Kröten-Buchmacher', sprite: 'toad', hp: 28, intents: [{ type: 'debuff', debuff: 'poison', v: 3 }, atk(6), blk(6)] },
      { name: 'Würfeldieb', sprite: 'rat@shadow', hp: 24, intents: [steal(8), atk(4, 2), blk(5)] },
      { name: 'Glücksfrosch', sprite: 'toad@gilded', hp: 30, intents: [blk(7), atk(7), steal(6)] },
      { name: 'Frost-Mimik', sprite: 'mimic@frost', hp: 27, intents: [atk(5), { type: 'debuff', debuff: 'weak', v: 1 }, atk(8)] },
      { name: 'Knochenwürfler', sprite: 'skullEnemy@blood', hp: 25, intents: [atk(3, 3), blk(5), atk(7)] },
    ],
    elite: [
      { name: 'Saalchef', sprite: 'ape', hp: 52, intents: [atk(9), { type: 'charge' }, atk(8), { type: 'attackBlock', v: 6, b: 8 }] },
      { name: 'Croupier-Gorilla', sprite: 'ape@shadow', hp: 56, intents: [steal(12), atk(5, 2), { type: 'charge' }, atk(10)] },
    ],
    boss: [{ name: 'Frostbank', sprite: 'slotmachine@frost', hp: 90, intents: [blk(12), { type: 'debuff', debuff: 'weak', v: 2 }, atk(6, 2), { type: 'charge' }, atk(11), steal(15)] }, { name: 'Die Bank', sprite: 'slotmachine', hp: 85, intents: [{ type: 'attackBlock', v: 8, b: 10 }, { type: 'debuff', debuff: 'jam', v: 2 }, atk(5, 3), { type: 'charge' }, atk(12)] }],
  },
  {
    normal: [
      { name: 'Kartenhai', sprite: 'shark', hp: 40, intents: [atk(8), atk(4, 3), blk(9)] },
      { name: 'Würfelgolem', sprite: 'golem', hp: 50, intents: [blk(12), atk(12), { type: 'debuff', debuff: 'weak', v: 2 }] },
      { name: 'Giftgeber', sprite: 'scorpion', hp: 42, intents: [{ type: 'debuff', debuff: 'poison', v: 5 }, atk(9), { type: 'attackBlock', v: 6, b: 6 }] },
      { name: 'Eishai', sprite: 'shark@frost', hp: 44, intents: [atk(5, 2), { type: 'debuff', debuff: 'weak', v: 2 }, atk(11)] },
      { name: 'Rubin-Golem', sprite: 'golem@blood', hp: 56, intents: [blk(14), { type: 'attackBlock', v: 9, b: 9 }, atk(14)] },
      { name: 'Schattenskorpion', sprite: 'scorpion@shadow', hp: 40, intents: [{ type: 'debuff', debuff: 'jam', v: 2 }, atk(4, 3), steal(14)] },
    ],
    elite: [
      { name: 'Zwillingsnarr', sprite: 'jester', hp: 85, intents: [atk(6, 3), { type: 'debuff', debuff: 'jam', v: 2 }, { type: 'charge' }, atk(12), blk(14)] },
      { name: 'Goldnarr', sprite: 'jester@gilded', hp: 90, intents: [steal(20), atk(7, 2), blk(16), { type: 'charge' }, atk(13)] },
    ],
    boss: [{ name: 'Goldene Fortuna', sprite: 'wheel@gilded', hp: 160, intents: [steal(25), atk(8, 3), blk(20), { type: 'charge' }, atk(19), { type: 'heal', v: 12 }] }, { name: 'Lady Fortuna', sprite: 'wheel', hp: 150, intents: [atk(7, 3), { type: 'heal', v: 15 }, { type: 'debuff', debuff: 'weak', v: 2 }, { type: 'charge' }, atk(18), blk(18)] }],
  },
  {
    normal: [
      { name: 'Tresorgeist', sprite: 'ghost', hp: 62, intents: [atk(12), { type: 'debuff', debuff: 'jam', v: 2 }, atk(6, 3)] },
      { name: 'Eisen-Türsteher', sprite: 'robot', hp: 75, intents: [blk(16), { type: 'attackBlock', v: 12, b: 10 }, atk(16)] },
      { name: 'Pestbankier', sprite: 'rat', tint: 'plague', hp: 66, intents: [{ type: 'debuff', debuff: 'poison', v: 7 }, atk(11), { type: 'debuff', debuff: 'weak', v: 2 }] },
      { name: 'Pestgeist', sprite: 'ghost@plague', hp: 64, intents: [{ type: 'debuff', debuff: 'poison', v: 6 }, atk(5, 3), { type: 'debuff', debuff: 'jam', v: 2 }] },
      { name: 'Goldroboter', sprite: 'robot@gilded', hp: 80, intents: [blk(18), steal(25), { type: 'attackBlock', v: 13, b: 12 }, atk(17)] },
      { name: 'Höllenrad', sprite: 'wheel@blood', hp: 70, intents: [atk(4, 4), { type: 'charge' }, atk(15), blk(12)] },
    ],
    elite: [
      { name: 'Jackpot-Hydra', sprite: 'dragon', hp: 130, intents: [atk(7, 4), { type: 'charge' }, atk(15), { type: 'heal', v: 18 }, blk(20)] },
      { name: 'Frostdrache', sprite: 'dragon@frost', hp: 125, intents: [{ type: 'debuff', debuff: 'weak', v: 2 }, atk(9, 3), { type: 'charge' }, atk(17), blk(18)] },
    ],
    boss: [{ name: 'Schattenfürst', sprite: 'devil@shadow', hp: 250, intents: [{ type: 'debuff', debuff: 'jam', v: 3 }, atk(9, 4), steal(40), { type: 'charge' }, atk(24), { type: 'heal', v: 15 }, blk(22)] }, { name: 'Der Ewige Geber', sprite: 'devil', hp: 240, intents: [{ type: 'attackBlock', v: 14, b: 15 }, { type: 'debuff', debuff: 'jam', v: 3 }, atk(8, 4), { type: 'charge' }, atk(22), { type: 'heal', v: 20 }, { type: 'debuff', debuff: 'poison', v: 6 }] }],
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
  thorny: { name: 'Dornig', desc: 'Jede Auslösung kostet dich 1 LP pro Stufe.' },
  greedy: { name: 'Gierig', desc: 'Gold-Belohnungen −20% pro Stufe.' },
  hexed: { name: 'Verhext', desc: '−1 Nachdreh pro Zug und Stufe.' },
  rusted: { name: 'Verrostet', desc: '−1 Stups pro Zug und Stufe.' },
  sealed: { name: 'Versiegelt', desc: '−1 Halten pro Zug und Stufe.' },
  armored: { name: 'Gehärtet', desc: 'Gegner-Block +30% pro Stufe.' },
  vampiric: { name: 'Vampirisch', desc: 'Gegner heilen 25% pro Stufe ihres verursachten Schadens.' },
  toxic: { name: 'Toxisch', desc: 'Jeder Kampf beginnt mit 2 Gift pro Stufe auf dir.' },
  swift: { name: 'Flink', desc: 'Gegner starten aufgeladen (erster Angriff ×2).' },
  inflation: { name: 'Inflation', desc: 'Ladenpreise +15% pro Stufe.' },
  giant: { name: 'Riesig', desc: 'Gegner-LP +15% pro Stufe.' },
};

export const PACK_TIERS = [
  { name: 'Bronze', cost: 0 },
  { name: 'Silber', cost: 20 },
  { name: 'Gold', cost: 45 },
];

/** Face draft pools per tier (cumulative). */
export const FACE_POOL: Face[][] = [
  [f('atk', 4), f('atk', 5), f('blk', 4), f('blk', 5), f('gold', 4), f('poison', 3), f('nudge'), f('lock'), f('heal', 3), f('bleed', 3), f('fire', 4), f('power', 2), f('clover'), f('reroll'), f('bomb', 5), f('bolt', 3), f('moon', 3), f('ice', 2), f('key'), f('tiara', 4), f('star', 10), f('bash')],
  [f('atk', 6), f('blk', 7), f('wild'), f('poison', 5), f('heal', 5), f('xmult', 25), f('gem', 5), f('seven'), f('skull', 3), f('infuse'), f('power', 3), f('bolt', 5), f('eye', 2), f('vortex'), f('bell', 2), f('bomb', 8), f('ice', 3)],
  [f('atk', 8), f('blk', 9), f('xmult', 50), f('poison', 7), f('skull', 5), f('power', 5), f('infuse'), f('bell', 4), f('eye', 4), f('star', 30), f('bolt', 8)],
];

export const SYMBOL_POOL: Sym[][] = [
  ['dagger', 'shield', 'coin', 'poison', 'bleed', 'flame', 'heart', 'clover', 'bomb', 'moon', 'ice', 'key', 'tiara'],
  ['mult', 'gem', 'seven', 'skull', 'bolt', 'star', 'eye', 'bell', 'vortex'],
  ['mult', 'gem', 'seven', 'vortex', 'star'],
];

export const META_UPGRADES = {
  vitalityCost: (lvl: number) => 8 + lvl * 6,
  vitalityMax: 5,
};
