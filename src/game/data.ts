import type { BossRule, ComboId, MachineId, Sym } from './types';

export const RARITY = ['Gewöhnlich', 'Selten', 'Episch', 'Mythisch'] as const;

export type SymClass = 'sweet' | 'luck' | 'treasure' | 'danger';

export interface SymbolDef {
  name: string;
  points: number;
  cls?: SymClass;
  desc: string;
}

export const SYMBOLS: Record<Sym, SymbolDef> = {
  cherry: { name: 'Kirsche', points: 3, cls: 'sweet', desc: '3 Punkte.' },
  lemon: { name: 'Zitrone', points: 4, cls: 'sweet', desc: '4 Punkte.' },
  heart: { name: 'Herz', points: 4, cls: 'sweet', desc: '4 Punkte. In einem Paar oder mehr: +1 Spielzug in dieser Ebene (max. 1 je Zug).' },
  seven: { name: 'Sieben', points: 7, cls: 'luck', desc: '7 Punkte. Drei oder mehr Sieben gewertet: JACKPOT, Multi ×2.' },
  clover: { name: 'Klee', points: 3, cls: 'luck', desc: '3 Punkte und +2 Multi.' },
  star: { name: 'Stern', points: 2, cls: 'luck', desc: '2 Punkte, Multi ×1.5.' },
  coin: { name: 'Münze', points: 2, cls: 'treasure', desc: '2 Punkte und +1 Gold.' },
  gem: { name: 'Diamant', points: 4, cls: 'treasure', desc: '4 Punkte und +3 Multi.' },
  bell: { name: 'Glocke', points: 6, cls: 'treasure', desc: '6 Punkte.' },
  bar: { name: 'BAR', points: 10, cls: 'treasure', desc: '10 Punkte.' },
  bomb: { name: 'Bombe', points: 20, cls: 'danger', desc: '20 Punkte, explodiert danach: verschwindet aus dem Automaten.' },
  skull: { name: 'Schädel', points: -5, cls: 'danger', desc: '−5 Punkte, aber Multi ×2.' },
  wild: { name: 'Regenbogen', points: 0, desc: 'Joker: zählt als das Symbol, das die beste Kombo ergibt (auch für Sammlungen).' },
  blank: { name: 'Niete', points: 0, desc: 'Nichts. Zählt nie – am besten neu drehen oder entfernen.' },
};

export const CLASS_NAME: Record<SymClass, string> = { sweet: 'Süß', luck: 'Glück', treasure: 'Schatz', danger: 'Gefahr' };

// ------------------------------------------------------------ Kombos

export interface ComboDef {
  name: string;
  desc: string;
  p: number;
  m: number;
  lp: number; // +Punkte je Stufe
  lm: number; // +Multi je Stufe
}

export const COMBOS: Record<ComboId, ComboDef> = {
  single: { name: 'Einzeln', desc: 'Nur das stärkste Symbol zählt.', p: 5, m: 1, lp: 10, lm: 1 },
  pair: { name: 'Paar', desc: '2 gleiche Symbole.', p: 10, m: 2, lp: 15, lm: 1 },
  twoPair: { name: 'Doppelpaar', desc: '2 × 2 gleiche Symbole.', p: 20, m: 2, lp: 20, lm: 1 },
  rainbow: { name: 'Bunte Reihe', desc: '5 verschiedene Symbole (keine Nieten).', p: 30, m: 3, lp: 25, lm: 2 },
  triple: { name: 'Drilling', desc: '3 gleiche Symbole.', p: 30, m: 3, lp: 20, lm: 2 },
  set: { name: 'Sammlung', desc: '5 Symbole derselben Gruppe (Süß, Glück, Schatz oder Gefahr).', p: 35, m: 4, lp: 15, lm: 2 },
  fullHouse: { name: 'Volles Haus', desc: '3 gleiche + 2 gleiche.', p: 40, m: 4, lp: 25, lm: 2 },
  four: { name: 'Vierling', desc: '4 gleiche Symbole.', p: 60, m: 7, lp: 30, lm: 3 },
  five: { name: 'Fünfling', desc: '5 gleiche Symbole.', p: 100, m: 12, lp: 35, lm: 3 },
};
export const COMBO_ORDER: ComboId[] = ['single', 'pair', 'twoPair', 'rainbow', 'triple', 'set', 'fullHouse', 'four', 'five'];

// ------------------------------------------------------------ Relikte

export interface RelicDef {
  name: string;
  icon: string;
  desc: string;
  rarity: 0 | 1 | 2 | 3;
}

export const RELICS: Record<string, RelicDef> = {
  hourglass: { name: 'Sanduhr', icon: 'hourglass', desc: '+1 Neu-Dreh in jeder Ebene.', rarity: 0 },
  loupe: { name: 'Lupe', icon: 'loupe', desc: 'Jedes gewertete Symbol +2 Punkte.', rarity: 0 },
  pit: { name: 'Kirschkern', icon: 'cherry', desc: 'Kirschen +4 Punkte.', rarity: 0 },
  press: { name: 'Zitronenpresse', icon: 'lemon', desc: 'Zitronen +4 Punkte.', rarity: 0 },
  clapper: { name: 'Klöppel', icon: 'bell', desc: 'Glocken +5 Punkte.', rarity: 0 },
  luckyCoin: { name: 'Glücksmünze', icon: 'coin', desc: 'Münzen geben +1 Gold extra.', rarity: 0 },
  spare: { name: 'Ersatzzug', icon: 'reel', desc: '+1 Spielzug in jeder Ebene.', rarity: 1 },
  piggy: { name: 'Sparschwein', icon: 'piggy', desc: 'Zinsen bis 10 statt 5 Gold.', rarity: 1 },
  whetstone: { name: 'Schleifstein', icon: 'gem', desc: 'Diamanten +2 Multi.', rarity: 1 },
  starChart: { name: 'Sternkarte', icon: 'star', desc: 'Sterne ×2 statt ×1.5.', rarity: 1 },
  deathMask: { name: 'Totenmaske', icon: 'skull', desc: 'Schädel ziehen keine Punkte ab.', rarity: 1 },
  coupon: { name: 'Rabattmarke', icon: 'tag', desc: 'Laden 25% günstiger.', rarity: 1 },
  fuse: { name: 'Zünder', icon: 'bomb', desc: 'Bomben bleiben im Automaten.', rarity: 2 },
  wide: { name: 'Breitbild', icon: 'reel', desc: '+1 Handgröße.', rarity: 2 },
  rigged: { name: 'Manipulierter Automat', icon: 'seven', desc: 'Jackpot schon ab zwei Sieben.', rarity: 2 },
  ringBox: { name: 'Ringkasten', icon: 'box', desc: '+1 Ringplatz.', rarity: 2 },
  wildHeart: { name: 'Wildes Herz', icon: 'wild', desc: 'Jeder gewertete Regenbogen +4 Multi.', rarity: 2 },
  magnet: { name: 'Magnet', icon: 'magnet', desc: 'Neu-Drehs ziehen bevorzugt Symbole, die schon in deiner Hand liegen.', rarity: 2 },
  crown: { name: 'Spielerkrone', icon: 'crown', desc: 'Multi ×2.', rarity: 3 },
  ascendant: { name: 'Aufsteigender Stern', icon: 'star', desc: 'Jeder Jackpot: dauerhaft Multi ×1.1.', rarity: 3 },
  blackHole: { name: 'Schwarzes Loch', icon: 'hole', desc: 'Nieten werden zu Regenbogen.', rarity: 3 },
};

// ------------------------------------------------------------ Automaten

export interface MachineDef {
  name: string;
  desc: string;
  cost: number;
  bag: Sym[];
  relics: string[];
  ring?: string;
}

/** 'cherry:6 lemon:5' → Liste */
const B = (s: string) => s.split(' ').flatMap((t) => {
  const [y, n] = t.split(':');
  return Array(Number(n ?? 1)).fill(y) as Sym[];
});

export const MACHINES: Record<MachineId, MachineDef> = {
  classic: { name: 'Klassiker', desc: 'Kirschen, Zitronen, Glocken. Der ehrliche Einarmige.', cost: 0, bag: B('cherry:6 lemon:5 bell:4 bar:3 seven:2 blank:4'), relics: [] },
  jeweler: { name: 'Juwelier', desc: 'Diamanten bringen Multi, Münzen füllen die Kasse.', cost: 6, bag: B('gem:4 coin:5 cherry:4 lemon:4 bell:2 bar:1 blank:4'), relics: ['luckyCoin'] },
  lucky: { name: 'Glückspilz', desc: 'Klee und Sieben. Jagt den Jackpot.', cost: 10, bag: B('seven:4 clover:5 cherry:4 lemon:3 bell:3 blank:5'), relics: [], ring: 'clover' },
  stars: { name: 'Sternwarte', desc: 'Sterne multiplizieren, Regenbogen sind Joker.', cost: 15, bag: B('star:3 wild:2 cherry:5 lemon:5 bell:3 bar:1 blank:5'), relics: ['starChart'] },
  bomber: { name: 'Sprengmeister', desc: 'Bomben: riesige Punkte, die sich selbst verbrauchen.', cost: 22, bag: B('bomb:5 cherry:5 lemon:5 bell:3 bar:1 blank:5'), relics: [] },
  skull: { name: 'Totenkopf', desc: 'Schädel verdoppeln den Multi – zum Preis von Punkten.', cost: 30, bag: B('skull:4 bar:4 bell:4 cherry:4 lemon:4 blank:4'), relics: [], ring: 'pair' },
};

export const MACHINE_ORDER: MachineId[] = ['classic', 'jeweler', 'lucky', 'stars', 'bomber', 'skull'];

export const BOSS_RULES: BossRule[] = [
  { id: 'small', name: 'Enges Fenster', desc: 'Handgröße −2.' },
  { id: 'blanks', name: 'Nietenflut', desc: '5 zusätzliche Nieten im Automaten.' },
  { id: 'ban', name: 'Verbot', desc: 'Ein Symbol zählt in dieser Ebene nichts.' },
  { id: 'ringLock', name: 'Ringsperre', desc: 'Der erste Ring ist ausgeschaltet.' },
  { id: 'short', name: 'Knappe Zeit', desc: '1 Spielzug weniger.' },
  { id: 'halfMult', name: 'Halbe Kombos', desc: 'Kombos geben nur halben Multi.' },
  { id: 'noRedraw', name: 'Festgefahren', desc: 'Keine Neu-Drehs.' },
];

export const SYMBOL_POOL: Sym[][] = [
  ['cherry', 'lemon', 'bell', 'clover', 'coin', 'heart', 'bar'],
  ['gem', 'seven', 'star', 'bomb', 'skull'],
  ['wild'],
];

export const LEVELS_PER_ACT = 3;
export const ACTS_TO_WIN = 8;
export const BASE_PLAYS = 4;
export const BASE_REDRAWS = 3;
export const HAND_SIZE = 8;
export const MAX_HAND = 10;
export const MAX_PLAY = 5;
export const MAX_RING_SLOTS = 7;
