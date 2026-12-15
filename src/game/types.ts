export type Sym =
  | 'cherry' | 'lemon' | 'bell' | 'bar' | 'seven' | 'clover' | 'coin' | 'gem' | 'star' | 'wild' | 'heart' | 'bomb' | 'skull' | 'blank';

export type MachineId = 'classic' | 'jeweler' | 'lucky' | 'stars' | 'bomber' | 'skull';

export type ComboId = 'single' | 'pair' | 'twoPair' | 'rainbow' | 'triple' | 'set' | 'fullHouse' | 'four' | 'five';

export interface Tile {
  id: string;
  sym: Sym;
}

export interface RingInst {
  uid: string;
  key: string;
  grow: number; // aufgebauter Wert wachsender Ringe
}

/** Ein Schritt der Wertung – die Oberfläche spielt sie nacheinander ab. */
export type ScoreStep = (
  | { kind: 'combo'; combo: ComboId; text: string }
  | { kind: 'sym'; tile: number; points: number; text?: string } // tile = Index in den gespielten Symbolen
  | { kind: 'ring'; index: number; text: string }
  | { kind: 'info'; text: string }
) & { p: number; m: number }; // Punkte und Multi nach diesem Schritt

export interface PlayResult {
  played: Tile[];
  scoring: number[]; // Indizes der wertenden Symbole
  combo: ComboId;
  points: number;
  mult: number;
  total: number;
  steps: ScoreStep[];
  gold: number;
  extraPlays: number;
  jackpot: boolean;
}

export interface BossRule {
  id: string;
  name: string;
  desc: string;
  sym?: Sym;
}

export interface Play {
  target: number;
  score: number;
  plays: number; // übrige Spielzüge
  playsUsed: number;
  redraws: number; // übrige Neu-Drehs
  handSize: number;
  deck: Tile[]; // Nachziehstapel (oben = Ende)
  discard: Tile[];
  hand: Tile[];
  dealKey: number;
  rule: BossRule | null;
  last: PlayResult | null;
  jackpots: number;
}

export type PackKind = 'symbol' | 'ring' | 'relic' | 'plan';

export type PackOption =
  | { kind: 'symbol'; sym: Sym; count: number }
  | { kind: 'ring'; ring: string }
  | { kind: 'relic'; relic: string }
  | { kind: 'plan'; combo: ComboId };

export type Pending =
  | { kind: 'removeSymbol'; itemId: string }
  | { kind: 'upgradeSymbol'; itemId: string }
  | { kind: 'ringReplace'; ring: string; itemId?: string };

export type ShopItem =
  | { id: string; kind: 'ring'; ring: string; price: number; sold: boolean }
  | { id: string; kind: 'relic'; relic: string; price: number; sold: boolean }
  | { id: string; kind: 'pack'; pack: PackKind; price: number; sold: boolean }
  | { id: string; kind: 'plan'; combo: ComboId; price: number; sold: boolean }
  | { id: string; kind: 'service'; service: 'remove' | 'upgrade' | 'slot' | 'hand'; price: number; sold: boolean };

export type RunScreen = 'play' | 'cleared' | 'shop' | 'pack' | 'gameover' | 'victory';

export interface RunStats {
  bestSpin: number;
  bestMult: number;
  spins: number;
  jackpots: number;
  goldEarned: number;
  packsOpened: number;
}

export interface Payout {
  base: number;
  spins: number; // übrige Spielzüge
  interest: number;
  total: number;
}

export interface RunSummary {
  result: 'gameover' | 'victory' | 'abandoned' | 'cashout';
  level: number;
  shards: number;
}

export interface Run {
  machine: MachineId;
  ascension: number;
  level: number; // 1-basiert, 3 pro Akt
  gold: number;
  bag: Sym[]; // alle Symbole des Automaten
  handSize: number;
  comboLv: Partial<Record<ComboId, number>>;
  rings: RingInst[];
  ringSlots: number;
  relics: string[];
  symLevels: Partial<Record<Sym, number>>;
  permMult: number;
  endless: boolean;
  screen: RunScreen;
  play: Play | null;
  payout: Payout | null;
  shop: ShopItem[];
  rerolls: number;
  pack: { kind: PackKind; options: PackOption[] } | null;
  pending: Pending | null;
  stats: RunStats;
  summary: RunSummary | null;
  idSeq: number;
}

export interface Meta {
  shards: number;
  totalShards: number;
  unlocked: MachineId[];
  maxAscension: number;
  runs: number;
  bestLevel: number;
  bestSpin: number;
  prestiges: number;
}

export interface FxEvent {
  id: number;
  kind: 'popup' | 'shake' | 'sound';
  text?: string;
  big?: boolean;
  sound?: 'coin' | 'jackpot' | 'fail' | 'clear' | 'buy';
}

export interface GameState {
  version: number;
  rng: number;
  meta: Meta;
  run: Run | null;
  events: FxEvent[];
  eventSeq: number;
}
