export type Sym =
  | 'cherry' | 'lemon' | 'bell' | 'bar' | 'seven' | 'clover' | 'coin' | 'gem' | 'star' | 'wild' | 'heart' | 'bomb' | 'skull' | 'blank';

export type MachineId = 'classic' | 'jeweler' | 'lucky' | 'stars' | 'bomber' | 'skull';

export interface Reel {
  id: string;
  strip: Sym[];
}

export interface RingInst {
  uid: string;
  key: string;
  grow: number; // aufgebauter Wert wachsender Ringe
}

/** Ein Schritt der Wertung – die Oberfläche spielt sie nacheinander ab. */
export type ScoreStep = (
  | { kind: 'sym'; reel: number; points: number; text?: string }
  | { kind: 'chain'; from: number; to: number; text: string; mult: number }
  | { kind: 'ring'; index: number; text: string }
  | { kind: 'info'; text: string }
  | { kind: 'line'; total: number }
) & { p: number; m: number; ln?: number }; // Punkte/Multi nach diesem Schritt; ln = Index in SpinResult.lines

/** Wertung einer Gewinnlinie. */
export interface LineResult {
  id: string;
  rows: number[]; // Reihe je Walze: 0 oben, 1 Mitte, 2 unten
  line: Sym[];
  points: number;
  mult: number;
  total: number;
}

export interface SpinResult {
  line: Sym[]; // Mittellinie
  lines: LineResult[];
  points: number;
  mult: number;
  total: number;
  steps: ScoreStep[];
  gold: number;
  extraSpins: number;
  jackpot: boolean;
  /** Punkte/Multi direkt nach den Symbolen (vor den Ringen) – für die Anzeige. */
  basePoints: number;
  baseMult: number;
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
  spinsLeft: number;
  spinsUsed: number;
  strips: Sym[][];
  /** Positionen der Walzen; null = dreht gerade. */
  stops: (number | null)[];
  spinning: boolean;
  spinKey: number;
  speed: number; // Felder pro Sekunde
  rule: BossRule | null;
  last: SpinResult | null;
  jackpots: number;
  /** Explodierte Bomben [Walze, Feld], die beim nächsten Dreh verschwinden. */
  boom: [number, number][];
}

export type PackKind = 'symbol' | 'ring' | 'relic';

export type PackOption =
  | { kind: 'symbol'; sym: Sym; count: number }
  | { kind: 'ring'; ring: string }
  | { kind: 'relic'; relic: string };

export type Pending =
  | { kind: 'symbolTarget'; sym: Sym; count: number }
  | { kind: 'removeSymbol'; itemId: string; reelId?: string }
  | { kind: 'upgradeSymbol'; itemId: string }
  | { kind: 'ringReplace'; ring: string; itemId?: string };

export type ShopItem =
  | { id: string; kind: 'ring'; ring: string; price: number; sold: boolean }
  | { id: string; kind: 'relic'; relic: string; price: number; sold: boolean }
  | { id: string; kind: 'pack'; pack: PackKind; price: number; sold: boolean }
  | { id: string; kind: 'service'; service: 'remove' | 'upgrade' | 'slot' | 'line' | 'reel'; price: number; sold: boolean };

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
  spins: number;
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
  reels: Reel[];
  rings: RingInst[];
  ringSlots: number;
  lines: string[]; // aktive Gewinnlinien (LINES)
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
