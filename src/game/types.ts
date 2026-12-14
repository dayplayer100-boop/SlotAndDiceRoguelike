export type Sym = 'dagger' | 'shield' | 'coin' | 'poison' | 'mult' | 'blank';
export type FaceKind = 'atk' | 'blk' | 'gold' | 'poison' | 'wild' | 'nudge' | 'lock' | 'heal' | 'blank';

export interface Face {
  kind: FaceKind;
  v: number;
}

export interface Die {
  id: string;
  faces: Face[];
  level: number;
}

export interface Reel {
  id: string;
  strip: Sym[];
}

export interface RolledDie {
  dieId: string;
  face: Face;
  used: boolean;
}

export interface ReelState {
  pos: number;
  locked: boolean;
  forced: Sym | null;
}

export type Intent =
  | { type: 'attack'; v: number; hits: number }
  | { type: 'block'; v: number }
  | { type: 'attackBlock'; v: number; b: number }
  | { type: 'debuff'; debuff: 'weak' | 'jam' | 'poison'; v: number }
  | { type: 'charge' }
  | { type: 'heal'; v: number };

export interface Enemy {
  key: string;
  name: string;
  emoji: string;
  hp: number;
  maxHp: number;
  block: number;
  poison: number;
  charged: boolean;
  intents: Intent[];
  intentIdx: number;
  kind: 'normal' | 'elite' | 'boss';
}

export interface Combat {
  enemy: Enemy;
  turn: number;
  dice: RolledDie[];
  strips: Sym[][];
  reels: ReelState[];
  locks: number;
  nudges: number;
  respins: number;
  fired: boolean;
  bonusFires: number;
  edge: number;
  playerBlock: number;
  playerPoison: number;
  playerWeak: number;
  rollKey: number;
  spinKey: number;
  log: string[];
}

export type ArchetypeId = 'rogue' | 'assassin' | 'highroller' | 'alchemist';

export interface RunStats {
  damageDealt: number;
  highestCombo: number;
  highestHit: number;
  goldEarned: number;
  enemiesKilled: number;
  bossesKilled: number;
  turns: number;
  crits: number;
}

export type PackKind = 'dice' | 'reel' | 'relic';

export type PackOption =
  | { kind: 'face'; face: Face }
  | { kind: 'symbol'; sym: Sym; count: number }
  | { kind: 'relic'; relic: string };

export type Pending =
  | { kind: 'faceTarget'; face: Face; dieId?: string }
  | { kind: 'symbolTarget'; sym: Sym; count: number }
  | { kind: 'upgradeDie' }
  | { kind: 'removeSymbol'; reelId?: string };

export interface ShopItem {
  id: 'dicePack' | 'reelPack' | 'relicPack' | 'upgradeDie' | 'removeSymbol' | 'heal' | 'newDie';
  price: number;
  sold: boolean;
}

export type RunScreen = 'combat' | 'reward' | 'shop' | 'pack' | 'bossCleared' | 'gameover' | 'victory';

export interface Run {
  archetype: ArchetypeId;
  ascension: number;
  floor: number;
  hp: number;
  maxHp: number;
  gold: number;
  dice: Die[];
  reels: Reel[];
  relics: string[];
  screen: RunScreen;
  combat: Combat | null;
  shop: ShopItem[];
  pack: { kind: PackKind; options: PackOption[] } | null;
  packReturn: RunScreen;
  pending: Pending | null;
  reward: { gold: number; freePack: PackKind | null } | null;
  stats: RunStats;
  idSeq: number;
  summary: RunSummary | null;
}

export interface RunSummary {
  result: 'death' | 'prestige' | 'victory';
  floor: number;
  score: number;
  shards: number;
  ascensionUnlocked: number | null;
  stats: RunStats;
  archetype: ArchetypeId;
  ascension: number;
  killedBy: string | null;
}

export interface Meta {
  shards: number;
  totalShards: number;
  unlockedArchetypes: ArchetypeId[];
  maxAscension: number;
  packTier: number; // 0 bronze, 1 silver, 2 gold
  vitality: number; // permanent +5 max HP levels
  runs: number;
  bestFloor: number;
  bestCombo: number;
  prestiges: number;
}

export interface FxEvent {
  id: number;
  kind: 'popup' | 'shake' | 'flash';
  text?: string;
  tone?: 'dmg' | 'block' | 'gold' | 'poison' | 'crit' | 'hurt' | 'heal' | 'info';
  target?: 'enemy' | 'player' | 'center';
  big?: boolean;
}

export interface GameState {
  version: number;
  rng: number;
  meta: Meta;
  run: Run | null;
  events: FxEvent[];
  eventSeq: number;
}
