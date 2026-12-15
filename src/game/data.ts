import type { BossRule, MachineId, Sym } from './types';

export const RARITY = ['Gewöhnlich', 'Selten', 'Episch', 'Mythisch'] as const;

export interface SymbolDef {
  name: string;
  points: number;
  desc: string;
}

export const SYMBOLS: Record<Sym, SymbolDef> = {
  cherry: { name: 'Kirsche', points: 3, desc: '3 Punkte.' },
  lemon: { name: 'Zitrone', points: 4, desc: '4 Punkte.' },
  bell: { name: 'Glocke', points: 6, desc: '6 Punkte.' },
  bar: { name: 'BAR', points: 10, desc: '10 Punkte.' },
  seven: { name: 'Sieben', points: 7, desc: '7 Punkte. 3er-Kette oder länger: JACKPOT, Multi ×2.' },
  clover: { name: 'Klee', points: 2, desc: '2 Punkte und +1 Multi.' },
  coin: { name: 'Münze', points: 1, desc: '1 Punkt und +1 Gold.' },
  gem: { name: 'Diamant', points: 2, desc: '2 Punkte und +2 Multi.' },
  star: { name: 'Stern', points: 0, desc: 'Multi ×1.5.' },
  wild: { name: 'Regenbogen', points: 0, desc: 'Passt zu jedem Symbol und verbindet Ketten. Zählt wie das Symbol der Kette.' },
  heart: { name: 'Herz', points: 2, desc: '2 Punkte. In einer Kette (2+): +1 Dreh in dieser Ebene (max. 1 je Dreh).' },
  bomb: { name: 'Bombe', points: 15, desc: '15 Punkte, explodiert danach: wird von der Walze entfernt.' },
  skull: { name: 'Schädel', points: -5, desc: '−5 Punkte, aber Multi ×2.' },
  blank: { name: 'Niete', points: 0, desc: 'Nichts. Unterbricht Ketten.' },
};

/** Ketten aus n gleichen Nachbarn: jedes Symbol zählt n-fach, dazu +Multi. */
export const CHAIN_MULT = [0, 0, 2, 4, 8, 12];

export interface RelicDef {
  name: string;
  icon: string;
  desc: string;
  rarity: 0 | 1 | 2 | 3;
}

export const RELICS: Record<string, RelicDef> = {
  slowmo: { name: 'Zeitlupe', icon: 'hourglass', desc: 'Walzen drehen 25% langsamer.', rarity: 0 },
  loupe: { name: 'Lupe', icon: 'loupe', desc: 'Jedes Symbol auf der Linie +1 Punkt.', rarity: 0 },
  pit: { name: 'Kirschkern', icon: 'cherry', desc: 'Kirschen +3 Punkte.', rarity: 0 },
  press: { name: 'Zitronenpresse', icon: 'lemon', desc: 'Zitronen +4 Punkte.', rarity: 0 },
  clapper: { name: 'Klöppel', icon: 'bell', desc: 'Glocken +5 Punkte.', rarity: 0 },
  luckyCoin: { name: 'Glücksmünze', icon: 'coin', desc: 'Münzen geben +1 Gold extra.', rarity: 0 },
  spare: { name: 'Ersatzdreh', icon: 'reel', desc: '+1 Dreh in jeder Ebene.', rarity: 1 },
  piggy: { name: 'Sparschwein', icon: 'piggy', desc: 'Zinsen bis 10 statt 5 Gold.', rarity: 1 },
  whetstone: { name: 'Schleifstein', icon: 'gem', desc: 'Diamanten +1 Multi.', rarity: 1 },
  starChart: { name: 'Sternkarte', icon: 'star', desc: 'Sterne ×1.75 statt ×1.5.', rarity: 1 },
  deathMask: { name: 'Totenmaske', icon: 'skull', desc: 'Schädel ziehen keine Punkte ab.', rarity: 1 },
  coupon: { name: 'Rabattmarke', icon: 'tag', desc: 'Laden 25% günstiger.', rarity: 1 },
  fuse: { name: 'Zünder', icon: 'bomb', desc: 'Bomben bleiben auf der Walze.', rarity: 2 },
  extraReel: { name: 'Extra-Walze', icon: 'reel', desc: '+1 Walze (max. 5) – Kopie einer deiner Walzen.', rarity: 2 },
  rigged: { name: 'Manipulierter Automat', icon: 'seven', desc: 'Jackpot schon ab einer 2er-Kette Sieben.', rarity: 2 },
  ringBox: { name: 'Ringkasten', icon: 'box', desc: '+1 Ringplatz.', rarity: 2 },
  wildHeart: { name: 'Wildes Herz', icon: 'wild', desc: 'Jeder Regenbogen auf der Linie +2 Multi.', rarity: 2 },
  magnet: { name: 'Magnet', icon: 'magnet', desc: 'Stoppt eine Walze 1 Feld neben dem Symbol der linken Nachbarin, rastet sie dort ein.', rarity: 2 },
  crown: { name: 'Spielerkrone', icon: 'crown', desc: 'Multi ×2.', rarity: 3 },
  ascendant: { name: 'Aufsteigender Stern', icon: 'star', desc: 'Jeder Jackpot: dauerhaft Multi ×1.1.', rarity: 3 },
  blackHole: { name: 'Schwarzes Loch', icon: 'hole', desc: 'Nieten werden zu Regenbogen.', rarity: 3 },
};

export interface MachineDef {
  name: string;
  desc: string;
  cost: number;
  reels: Sym[][];
  relics: string[];
  ring?: string;
}

const R = (s: string) => s.split(' ') as Sym[];

export const MACHINES: Record<MachineId, MachineDef> = {
  classic: {
    name: 'Klassiker', desc: 'Kirschen, Zitronen, Glocken. Der ehrliche Einarmige.', cost: 0,
    reels: [R('cherry cherry cherry lemon lemon bell bar blank'), R('cherry cherry lemon lemon bell bell bar blank'), R('cherry cherry cherry lemon bell bar seven blank')],
    relics: [],
  },
  jeweler: {
    name: 'Juwelier', desc: 'Diamanten bringen Multi, Münzen füllen die Kasse.', cost: 6,
    reels: [R('gem gem coin coin cherry cherry lemon blank'), R('gem coin coin cherry lemon lemon bell blank'), R('gem gem coin cherry cherry lemon bar blank')],
    relics: ['luckyCoin'],
  },
  lucky: {
    name: 'Glückspilz', desc: 'Klee und Sieben. Jagt den Jackpot.', cost: 10,
    reels: [R('seven seven clover clover cherry lemon bell blank'), R('seven clover clover cherry cherry lemon bell blank'), R('seven seven clover cherry lemon lemon bar blank')],
    relics: [],
    ring: 'clover',
  },
  stars: {
    name: 'Sternwarte', desc: 'Sterne multiplizieren, Regenbogen verbinden.', cost: 15,
    reels: [R('star wild cherry cherry lemon lemon bell blank'), R('star cherry cherry lemon lemon bell bar blank'), R('star wild cherry lemon lemon bell bell blank')],
    relics: ['starChart'],
  },
  bomber: {
    name: 'Sprengmeister', desc: 'Bomben: riesige Punkte, die sich selbst verbrauchen.', cost: 22,
    reels: [R('bomb bomb cherry cherry lemon bell blank blank'), R('bomb cherry cherry lemon lemon bell blank blank'), R('bomb bomb cherry lemon lemon bar blank blank')],
    relics: [],
  },
  skull: {
    name: 'Totenkopf', desc: 'Schädel verdoppeln den Multi – zum Preis von Punkten.', cost: 30,
    reels: [R('skull skull bar bar bell cherry lemon blank'), R('skull bar bell bell cherry cherry lemon blank'), R('skull skull bar bell cherry lemon lemon blank')],
    relics: [],
    ring: 'pair',
  },
};

export const MACHINE_ORDER: MachineId[] = ['classic', 'jeweler', 'lucky', 'stars', 'bomber', 'skull'];

export const BOSS_RULES: BossRule[] = [
  { id: 'fast', name: 'Turbo', desc: 'Walzen drehen doppelt so schnell.' },
  { id: 'blanks', name: 'Nietenflut', desc: 'Jede Walze bekommt 2 Nieten dazu.' },
  { id: 'ban', name: 'Verbot', desc: 'Ein Symbol zählt in dieser Ebene nichts.' },
  { id: 'ringLock', name: 'Ringsperre', desc: 'Der erste Ring ist ausgeschaltet.' },
  { id: 'short', name: 'Knappe Zeit', desc: '1 Dreh weniger.' },
  { id: 'halfChain', name: 'Halbe Ketten', desc: 'Ketten geben nur halben Multi.' },
];

export const SYMBOL_POOL: Sym[][] = [
  ['cherry', 'lemon', 'bell', 'clover', 'coin', 'heart', 'bar'],
  ['gem', 'seven', 'star', 'bomb', 'skull'],
  ['wild'],
];

export const LEVELS_PER_ACT = 3;
export const ACTS_TO_WIN = 8;
export const BASE_SPINS = 4;
export const MAX_REELS = 5;
export const MAX_RING_SLOTS = 7;

// ------------------------------------------------------------ Gewinnlinien

export interface LineDef {
  name: string;
  desc: string;
  rows: (n: number) => number[]; // Reihe je Walze (0 oben, 1 Mitte, 2 unten)
}

const diag = (n: number) => Array.from({ length: n }, (_, i) => Math.round((i * 2) / (n - 1)));
const vee = (n: number) => Array.from({ length: n }, (_, i) => {
  const c = (n - 1) / 2;
  return Math.round(2 - (Math.abs(i - c) / c) * 2);
});

export const LINES: Record<string, LineDef> = {
  mid: { name: 'Mitte', desc: 'Die mittlere Reihe.', rows: (n) => Array(n).fill(1) },
  top: { name: 'Oben', desc: 'Die obere Reihe.', rows: (n) => Array(n).fill(0) },
  bot: { name: 'Unten', desc: 'Die untere Reihe.', rows: (n) => Array(n).fill(2) },
  down: { name: 'Diagonale ↘', desc: 'Von links oben nach rechts unten.', rows: diag },
  up: { name: 'Diagonale ↗', desc: 'Von links unten nach rechts oben.', rows: (n) => diag(n).map((r) => 2 - r) },
  vee: { name: 'Tal V', desc: 'Außen oben, in der Mitte unten.', rows: vee },
  roof: { name: 'Dach Λ', desc: 'Außen unten, in der Mitte oben.', rows: (n) => vee(n).map((r) => 2 - r) },
};
export const LINE_ORDER = ['mid', 'top', 'bot', 'down', 'up', 'vee', 'roof'];
export const START_REELS = 3;
