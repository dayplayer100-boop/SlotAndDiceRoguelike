export type Sym =
  | 'dagger' | 'shield' | 'coin' | 'poison' | 'mult' | 'blank'
  | 'bleed' | 'flame' | 'heart' | 'gem' | 'skull' | 'clover' | 'seven'
  | 'bomb' | 'bolt' | 'star' | 'moon' | 'ice' | 'key' | 'vortex' | 'eye' | 'tiara' | 'bell';

export type FaceKind =
  | 'atk' | 'blk' | 'gold' | 'poison' | 'wild' | 'nudge' | 'lock' | 'heal' | 'blank'
  | 'xmult' | 'power' | 'bleed' | 'fire' | 'gem' | 'skull' | 'clover' | 'seven' | 'infuse' | 'reroll'
  | 'bomb' | 'bolt' | 'star' | 'moon' | 'ice' | 'key' | 'vortex' | 'eye' | 'tiara' | 'bell' | 'bash';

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
  | { type: 'heal'; v: number }
  | { type: 'steal'; v: number };

export interface Enemy {
  key: string;
  name: string;
  sprite: string;
  tint: string | null;
  hp: number;
  maxHp: number;
  block: number;
  poison: number;
  bleed: number;
  charged: boolean;
  chill?: number;
  frozen?: number; // Absoluter Nullpunkt: setzt so viele Gegnerzüge aus
  intents: Intent[];
  intentIdx: number;
  kind: 'normal' | 'elite' | 'boss';
  dmgMul: number;
  blockMul: number;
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
  bonusCap: number;
  edge: number;
  power: number;
  turnMult: number;
  firesThisCombat: number;
  nudgesUsed: number;
  playerBlock: number;
  playerPoison: number;
  playerWeak: number;
  rollKey: number;
  spinKey: number;
  log: string[];
  skillCd: number;
  ultCharge: number;
  ultUsedThisTurn: boolean;
  /** Skill/Ult wartet auf ein Ziel: Würfel, Walze, Symbol der Walze `targetReel`, oder Vorsehung (alle Walzen nacheinander). */
  pendingTarget?: 'reel' | 'die' | 'symbol' | 'providence';
  targetReel?: number;
  tb: Record<string, number>; // Zug-Buffs (werden zu Zugbeginn geleert)
  cb: Record<string, number>; // Kampf-Zähler
  foresight?: number[][]; // vorab gewürfelte Walzenpositionen (Dritter Blick)
  lastDie?: Face | null;
}

export type ArchetypeId =
  | 'rogue' | 'assassin' | 'highroller' | 'alchemist'
  | 'paladin' | 'pyro' | 'stormcaller' | 'astronomer' | 'jeweler' | 'bellringer' | 'locksmith' | 'necro' | 'bomber' | 'seer';

export interface RunStats {
  damageDealt: number;
  highestCombo: number;
  highestHit: number;
  highestMult: number;
  goldEarned: number;
  enemiesKilled: number;
  bossesKilled: number;
  turns: number;
  crits: number;
  packsOpened: number;
  ringsTriggered: number;
}

export type PackKind = 'dice' | 'reel' | 'relic' | 'mythic' | 'ring';

export interface RingInst {
  uid: string;
  key: string;
  grow: number; // accumulated growth for scaling rings
}

export type PackOption =
  | { kind: 'face'; face: Face }
  | { kind: 'symbol'; sym: Sym; count: number }
  | { kind: 'relic'; relic: string }
  | { kind: 'ring'; ring: string };

export type Pending =
  | { kind: 'faceTarget'; face: Face; dieId?: string }
  | { kind: 'symbolTarget'; sym: Sym; count: number }
  | { kind: 'upgradeDie' }
  | { kind: 'removeSymbol'; reelId?: string }
  | { kind: 'fuseDice'; first?: string }
  | { kind: 'fuseSymbol' }
  | { kind: 'ringReplace'; ring: string; fromPack: boolean };

export interface ShopItem {
  id: 'dicePack' | 'reelPack' | 'relicPack' | 'ringPack' | 'upgradeDie' | 'removeSymbol' | 'heal' | 'newDie' | 'ringSlot' | 'pedestal1' | 'pedestal2' | 'cleanse';
  price: number;
  sold: boolean;
  ring?: string;
}

export type RunScreen =
  | 'combat' | 'reward' | 'crossroads' | 'shop' | 'forge' | 'path' | 'pack' | 'bossCleared' | 'gameover' | 'victory';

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
  rings: RingInst[];
  ringSlots: number;
  symLevels: Partial<Record<Sym, number>>;
  permMult: number;
  blights: string[];
  endless: boolean;
  screen: RunScreen;
  combat: Combat | null;
  shop: ShopItem[];
  forgeUsed: boolean;
  pack: { kind: PackKind; options: PackOption[] } | null;
  packReturn: RunScreen;
  pending: Pending | null;
  reward: { gold: number; freePack: PackKind | null } | null;
  stats: RunStats;
  idSeq: number;
  summary: RunSummary | null;
  lv: number;
  xp: number;
  xpToNext: number;
  talents: Record<string, number>;
  evolutions: string[];
  flags: Record<string, boolean>;
  counters: Record<string, number>; // Evolutions-/Talent-Zähler über den Lauf
  levelUp: { options: string[]; queue: number } | null;
  ultBank: number; // Ult-Ladung, die in den nächsten Kampf mitgenommen wird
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
  endless: boolean;
  masteryXp?: number;
}

export interface Meta {
  shards: number;
  totalShards: number;
  unlockedArchetypes: ArchetypeId[];
  maxAscension: number;
  packTier: number; // 0 bronze, 1 silver, 2 gold
  vitality: number;
  runs: number;
  bestFloor: number;
  bestCombo: number;
  prestiges: number;
  unlockedNodes: string[];
  heroMastery: Record<string, { xp: number; lv: number; loadout: 0 | 1 }>;
}

export interface FxEvent {
  id: number;
  kind: 'popup' | 'shake' | 'flash' | 'ring';
  ring?: number; // ring slot index for 'ring' events
  delay?: number; // ms, so ring cascades play left-to-right before the hit lands
  text?: string;
  tone?: 'dmg' | 'block' | 'gold' | 'poison' | 'crit' | 'hurt' | 'heal' | 'info' | 'mult';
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
