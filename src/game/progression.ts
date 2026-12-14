import type { ArchetypeId, Face, Run } from './types';

// ============================================================ Skill / Talent / Meta / Synergy data (alle Texte deutsch)

export type SynergyTag = 'blade' | 'shield' | 'poison' | 'fire' | 'storm' | 'gold' | 'luck' | 'gem';
export type TalentTag = SynergyTag | 'ring' | 'dice' | 'reel' | 'risk';

export interface SkillDef {
  id: string; heroId: ArchetypeId; name: string; desc: string;
  cd: number; goldCost?: number; hpCost?: number; target: 'none' | 'reel' | 'die';
}
export interface UltimateDef {
  id: string; heroId: ArchetypeId; name: string; desc: string;
}
export interface TalentDef {
  id: string; name: string; desc: string; tag: TalentTag; maxRank: number;
}
export interface TreeNodeDef {
  id: string; branch: 'root' | 'manipulation' | 'combat' | 'vault' | 'shadow';
  name: string; desc: string; cost: number; isKeystone: boolean; requires: string[];
}
export interface EvolutionDef {
  id: string; name: string; desc: string;
  reqRelics?: string[]; reqRings?: string[]; reqSymbol?: { id: string; minLv: number };
  cond: string; // Klartext der Zusatzbedingung
  resultType: 'relic' | 'ring' | 'symbol'; resultId: string;
}

export const ULT_MAX = 100;
export const ULT_GAIN = { crit: 25, kill: 20, die: 10 };

export const SKILLS: Record<ArchetypeId, SkillDef> = {
  rogue: { id: 'loadedThrow', heroId: 'rogue', name: 'Gezinkter Wurf', desc: 'Dreht 1 ungenutzten Würfel auf seine stärkste Seite.', cd: 2, target: 'die' },
  assassin: { id: 'oilBlade', heroId: 'assassin', name: 'Klinge ölen', desc: '+3 Schärfe, verdoppelt die Blutung am Gegner.', cd: 2, target: 'none' },
  highroller: { id: 'allRed', heroId: 'highroller', name: 'Alles auf Rot', desc: '+2 Nachdrehs. Fällt danach eine 3er-Kette: +20 Gold.', cd: 1, goldCost: 10, target: 'none' },
  alchemist: { id: 'distill', heroId: 'alchemist', name: 'Destillieren', desc: 'Wandelt deinen Block in 50% Gift am Gegner um.', cd: 2, target: 'none' },
  paladin: { id: 'shieldWall', heroId: 'paladin', name: 'Schildwall', desc: 'Verdoppelt Block; behält 100% Block in den nächsten Zug.', cd: 2, target: 'none' },
  pyro: { id: 'accelerant', heroId: 'pyro', name: 'Brandbeschleuniger', desc: 'Flammen und Bomben machen diesen Zug ×2 Schaden.', cd: 1, hpCost: 3, target: 'none' },
  stormcaller: { id: 'static', heroId: 'stormcaller', name: 'Statische Ladung', desc: '+2 Frost; Blitzketten treffen diesen Zug +1×.', cd: 2, target: 'none' },
  astronomer: { id: 'constellation', heroId: 'astronomer', name: 'Konstellation', desc: 'Kopiert den Effekt des zuletzt genutzten Würfels.', cd: 3, target: 'none' },
  jeweler: { id: 'grind', heroId: 'jeweler', name: 'Schleifen', desc: 'Symbol der gewählten Walze (Linie) dauerhaft +1 Stufe.', cd: 2, goldCost: 15, target: 'reel' },
  bellringer: { id: 'discord', heroId: 'bellringer', name: 'Misstöne', desc: 'Stupst jede freie Walze zufällig ±1; +1 Nachdreh.', cd: 2, target: 'none' },
  locksmith: { id: 'lockpick', heroId: 'locksmith', name: 'Dietrich', desc: 'Setzt eine Walze auf ein wählbares Symbol ihrer Rolle.', cd: 2, target: 'reel' },
  necro: { id: 'soulHarvest', heroId: 'necro', name: 'Seelenernte', desc: 'Verbraucht 4 Gift/Blutung: 20% der aktuellen Gegner-LP als echter Schaden.', cd: 2, target: 'none' },
  bomber: { id: 'lightFuse', heroId: 'bomber', name: 'Lunte zünden', desc: 'Erzwingt 1 Bombe auf einer zufälligen freien Walze.', cd: 1, hpCost: 2, target: 'none' },
  seer: { id: 'thirdSight', heroId: 'seer', name: 'Dritter Blick', desc: 'Zeigt die nächsten 2 Walzenergebnisse; +2 Schärfe.', cd: 2, target: 'none' },
};

export const ULTS: Record<ArchetypeId, UltimateDef> = {
  rogue: { id: 'cardSharp', heroId: 'rogue', name: 'Falschspieler-Trick', desc: 'Erzwingt auf allen Walzen das Symbol des 1. Würfels.' },
  assassin: { id: 'thousandCuts', heroId: 'assassin', name: 'Tausend Schnitte', desc: '+5 Schärfe, dann sofortiger Dolchhagel.' },
  highroller: { id: 'breakBank', heroId: 'highroller', name: 'Hausbank sprengen', desc: 'Münzen und Tiaras auf der Linie werden Glücks-7en.' },
  alchemist: { id: 'transmute', heroId: 'alchemist', name: 'Große Transmutation', desc: 'Verdoppelt Gift und Blutung; heilt 50% der Summe.' },
  paladin: { id: 'judgement', heroId: 'paladin', name: 'Göttliches Urteil', desc: 'Echter Schaden = 2× Block; heilt 15% max. LP.' },
  pyro: { id: 'infernoReel', heroId: 'pyro', name: 'Inferno-Walze', desc: '+1 Flamme dauerhaft auf jeder Walze; löst die Linie sofort gratis aus.' },
  stormcaller: { id: 'absoluteZero', heroId: 'stormcaller', name: 'Absoluter Nullpunkt', desc: 'Friert den Gegner 1 Zug ein; diesen Zug ×3 Schaden.' },
  astronomer: { id: 'supernovaCollapse', heroId: 'astronomer', name: 'Supernova-Kollaps', desc: 'Verdoppelt Kraft; Sterne auf der Linie werden Juwelen.' },
  jeweler: { id: 'crownRain', heroId: 'jeweler', name: 'Kronjuwelen-Regen', desc: 'Diesen Zug: jedes Symbol auf der Linie gibt zusätzlich +×0.25 MULTI.' },
  bellringer: { id: 'greatPeal', heroId: 'bellringer', name: 'Großes Geläut', desc: 'Löst die Linie 2× gratis aus, mit +1.0 Kombo.' },
  locksmith: { id: 'safecracker', heroId: 'locksmith', name: 'Tresorknacker', desc: '+3 Halten, +3 Stups; gehaltene Walzen je ×1.5 MULTI diesen Zug.' },
  necro: { id: 'deathKnell', heroId: 'necro', name: 'Todesglocke', desc: 'Diesen Zug: Schädel treffen 15% max. LP pro Symbol.' },
  bomber: { id: 'chainReaction', heroId: 'bomber', name: 'Kettenreaktion', desc: 'Zündet alle Bomben auf allen Walzen sofort (echter Schaden).' },
  seer: { id: 'providence', heroId: 'seer', name: 'Vorsehung', desc: 'Wähle für JEDE Walze das gewünschte Symbol.' },
};

// ------------------------------------------------------------ Talente (48)

const T = (id: string, name: string, tag: TalentTag, maxRank: number, desc: string): TalentDef => ({ id, name, tag, maxRank, desc });

export const TALENTS: Record<string, TalentDef> = Object.fromEntries([
  T('jagged', 'Schartige Klinge', 'blade', 2, 'Jeder Dolchhagel-Treffer gibt +1 Blutung je Rang.'),
  T('assassinate', 'Meuchelmord', 'blade', 1, 'Die erste Dolchkette (2+) jedes Kampfes macht ×2 Schaden.'),
  T('whetMaster', 'Schleifstein-Meister', 'blade', 2, 'Jeder Stups gibt +1 Schärfe je Rang.'),
  T('doubleStab', 'Doppelstich', 'blade', 1, 'Eine 2er-Dolchkette zählt als 3er-Kette.'),
  T('spikedArmor', 'Stachelpanzer', 'shield', 2, 'Am Zugende trifft 30% deines Blocks je Rang den Gegner.'),
  T('fortress', 'Festung', 'shield', 3, 'Jeder Kampf beginnt mit +8 Block je Rang.'),
  T('shieldBash', 'Schildstoß', 'shield', 2, 'Fängt dein Block einen Angriff ab: +1 Kraft je Rang.'),
  T('ironReserve', 'Eiserne Reserve', 'shield', 3, 'Bis zu 5 Block je Rang bleiben zwischen Zügen erhalten.'),
  T('corrosive', 'Ätzendes Gift', 'poison', 2, 'Zu Zugbeginn senkt Gift den Gegner-Block um Gift × Rang.'),
  T('bloodFountain', 'Blutfontäne', 'poison', 1, 'Kill mit Blutung am Gegner heilt 50% der Blutung.'),
  T('snakebite', 'Schlangenbiss', 'poison', 2, 'Jeder 3. Treffer gibt +2 Gift je Rang.'),
  T('virulence', 'Virulenz', 'poison', 2, 'Strudel-Multiplikator +×0.5 je Rang.'),
  T('pyromania', 'Pyromanie', 'fire', 2, 'Flammenkette (2+) gibt +1 Nachdreh je Rang.'),
  T('dudGuard', 'Blindgänger-Schutz', 'fire', 1, 'Jede Bombe hat 50% Chance, keinen Selbstschaden zu machen.'),
  T('afterburn', 'Nachbrenner', 'fire', 2, 'Am Zugende: 2 echter Schaden (×MULTI) je gezündeter Bombe und Rang.'),
  T('heatwave', 'Hitzewelle', 'fire', 3, 'Echter Schaden +25% je Rang.'),
  T('supercond', 'Supraleiter', 'storm', 2, 'Blitztreffer +3 Schaden je Rang, wenn der Gegner Frost hat.'),
  T('permafrost', 'Permafrost', 'storm', 1, 'Frost am Gegner sinkt nur noch jeden 2. Zug.'),
  T('chainBolt', 'Kettenblitz', 'storm', 2, 'Jeder Blitztreffer hat 25% je Rang Chance, doppelt zu treffen.'),
  T('iceShards', 'Eissplitter', 'storm', 1, 'Erreicht Frost 6+: 15 echter Schaden (×MULTI), 1× pro Zug.'),
  T('compound', 'Zinseszins', 'gold', 2, 'Nach jedem Kampf +5% je Rang Zinsen auf Gold (max. 30).'),
  T('goldRush', 'Goldrausch', 'gold', 2, '+×0.2 MULTI je Rang für jede Tiara auf der Linie.'),
  T('bribe', 'Bestechung', 'gold', 1, '1× pro Kampf: zahlt automatisch 20 G und halbiert einen Angriff ab 10.'),
  T('treasure', 'Schatzsucher', 'gold', 2, 'Seltene Packs/Ringe +15% wahrscheinlicher je Rang.'),
  T('fourLeaf', 'Vierblättrig', 'luck', 2, 'Jeder Klee auf der Linie: +1 Schärfe und +2 Gold je Rang.'),
  T('nearMiss', 'Knapp daneben', 'luck', 1, 'Zwei 7en auf der Linie ohne Jackpot: ×1.5 MULTI.'),
  T('luckyStreak', 'Glückssträhne', 'luck', 2, 'Kritischer Ausbruch: +1 Stups je Rang im nächsten Zug.'),
  T('riskRoll', 'Risikowurf', 'luck', 2, 'Jede Niete auf der Linie gibt +2 Gold je Rang.'),
  T('caratCut', 'Karatschliff', 'gem', 1, 'Juwelen geben +×0.35 statt +×0.25 pro Symbol.'),
  T('stardust', 'Sternenstaub', 'gem', 2, 'Jeder 2. Kritische Ausbruch: dauerhaft ×(1+0.05 je Rang) MULTI.'),
  T('prismSight', 'Prismenblick', 'gem', 1, 'Juwelen verbinden Ketten wie Joker und behalten ihren MULTI.'),
  T('overload', 'Überladung', 'gem', 1, 'Auslösung mit MULTI über ×10 heilt 5 LP.'),
  T('ringmaster', 'Ringmeister', 'ring', 2, 'Der linke Ring wirkt +20% je Rang stärker.'),
  T('resonance', 'Resonanz', 'ring', 1, 'Zwei ×-Ringe direkt nacheinander: zusätzlich ×1.2.'),
  T('smithing', 'Schmiedekunst', 'ring', 1, 'Ringe und Ring-Packs kosten 20% weniger.'),
  T('focusSlot', 'Fokus-Slot', 'ring', 1, 'Der mittlere Ring hat keinen Malus (Pakt, Zocker, Glas).'),
  T('extraPip', 'Zusatzpip', 'dice', 2, 'Genutzte Zahlenseiten +1 je Rang (xMULTI +5% je Rang).'),
  T('quickRoll', 'Schnellwurf', 'dice', 2, 'Der 1. genutzte Würfel pro Zug gibt +3 Block je Rang.'),
  T('heavyDie', 'Schwerer Würfel', 'dice', 2, 'In Walzen gesetzte Würfel: Symbol +2 Grundwert je Rang.'),
  T('pairBonus', 'Pasch-Bonus', 'dice', 1, 'Zwei gleiche Würfelseiten zu Zugbeginn: +1 Nachdreh.'),
  T('finesse', 'Feingefühl', 'reel', 1, 'Stupser können die Walze um 1 oder 2 Felder bewegen.'),
  T('magnetism', 'Magnetismus', 'reel', 2, 'Gehaltene Walzen: Symbol +1 Grundwert je Rang.'),
  T('freeSpin', 'Freidreh', 'reel', 1, 'Der 1. Nachdreh jedes Kampfes ist gratis.'),
  T('cleanReel', 'Saubere Rolle', 'reel', 3, 'Entfernt sofort 1 Niete von einer Walze.'),
  T('curseEater', 'Fluchfresser', 'risk', 2, '+×0.15 MULTI je Rang für jeden aktiven Fluch.'),
  T('adrenaline', 'Adrenalin', 'risk', 1, 'Unter 30% LP zu Zugbeginn: +1 Nachdreh, +1 Stups.'),
  T('bloodToll', 'Blutzoll', 'risk', 1, 'Ohne Nachdrehs kannst du für 3 LP nachdrehen.'),
  T('impostor', 'Hochstapler', 'risk', 1, 'Elite-Kills geben eine zusätzliche Talentwahl.'),
].map((t) => [t.id, t]));

export const TALENT_TAG_NAME: Record<TalentTag, string> = {
  blade: 'Klinge', shield: 'Schild', poison: 'Gift', fire: 'Feuer', storm: 'Sturm', gold: 'Gold', luck: 'Glück', gem: 'Juwel',
  ring: 'Ringe', dice: 'Würfel', reel: 'Walzen', risk: 'Risiko',
};

export function xpToNext(lv: number) {
  return 25 + 15 * lv + 5 * lv * lv;
}

export function xpForKill(floor: number, kind: 'normal' | 'elite' | 'boss') {
  return (10 + 3 * floor) * (kind === 'boss' ? 3 : kind === 'elite' ? 2 : 1);
}

export function talentRank(run: Run, id: string) {
  return run.talents?.[id] ?? 0;
}

// ------------------------------------------------------------ Casino-Lizenz (Meta-Baum, 1 + 32 Knoten = 877 Splitter)

const N = (id: string, branch: TreeNodeDef['branch'], name: string, cost: number, desc: string, requires: string[], isKeystone = false): TreeNodeDef =>
  ({ id, branch, name, cost, desc, requires, isKeystone });

const COSTS = [8, 12, 25, 18, 22, 28, 45, 60];
const branch = (b: TreeNodeDef['branch'], p: string, nodes: [string, string][]) =>
  nodes.map(([name, desc], i) => N(`${p}${i + 1}`, b, name, COSTS[i], desc, [i === 0 ? 'L0' : `${p}${i}`], i === 2 || i === 6));

export const TREE: TreeNodeDef[] = [
  N('L0', 'root', 'Lizenz Stufe 1', 5, 'Öffnet die vier Äste der Casino-Lizenz.', []),
  ...branch('manipulation', 'M', [
    ['Flinke Finger', '+1 Stups im ersten Zug jedes Kampfes.'],
    ['Feste Hand', '+1 Halten im ersten Zug jedes Kampfes.'],
    ['Präzisionsstups', 'Stupser bewegen die Walze wahlweise um 1 oder 2 Felder.'],
    ['Glücksklee', 'Jeder Lauf startet mit 1 Klee auf der ersten Walze.'],
    ['Nachjustieren', 'Kritischer Ausbruch: +1 Stups (1× pro Zug).'],
    ['Meisterschmied', 'Rast in der Schmiede heilt 60% mehr.'],
    ['Walzentausch', '1× pro Zug: tausche eine Walze mit ihrer rechten Nachbarin.'],
    ['Dauerdreher', '+1 Nachdreh in jedem Zug.'],
  ]),
  ...branch('combat', 'K', [
    ['Wetzblick', 'Jeder Kampf beginnt mit +2 Schärfe.'],
    ['Kritschmiede', 'Auslösungen mit Kritischem Ausbruch: +15% Schaden.'],
    ['Infusionsgriff', '1× pro Kampf: der erste in eine Walze gesetzte Würfel infundiert dauerhaft.'],
    ['Toxikologe', '+1 Gift bzw. Blutung bei jeder Anwendung.'],
    ['Zähigkeit', '+6 max. LP; Herzen heilen +1 pro Symbol.'],
    ['Feuerweihe', 'Echter Schaden einer Auslösung +2 (vor MULTI).'],
    ['Doppelschlag', 'Eine 5er-Kette löst den Schaden doppelt aus.'],
    ['Kampfgeist', 'Jeder Kampf beginnt mit +1 Kraft.'],
  ]),
  ...branch('vault', 'T', [
    ['Startkapital', '+15 Startgold.'],
    ['Stammkunde', 'Der erste Laden-Neuwurf jedes Ladens ist gratis.'],
    ['Zweite Chance', '1× pro Lauf: ein Booster-Pack neu würfeln.'],
    ['Kopfgeld', '+2 Gold pro gewonnenem Kampf.'],
    ['Pfandleiher', 'Ringe verkaufen für 75% statt 50%.'],
    ['Schmiedepass', 'Schmiede: nach der ersten Aktion eine zweite für 10 G.'],
    ['Ringsammler', 'Jeder Lauf startet mit 5 Ringplätzen.'],
    ['Erbstück', 'Jeder Lauf startet mit der Wahl aus 3 Ringen.'],
  ]),
  ...branch('shadow', 'S', [
    ['Abgehärtet', 'Selbstschaden pro Auslösung −1 (min. 1).'],
    ['Elitejäger', 'Elite-Kills geben +10 Gold.'],
    ['Fluchbrecher', 'Im Laden kannst du für 40 G einen Fluch entfernen.'],
    ['Splittersucher', '+10% Splitter am Laufende.'],
    ['Blutopfer', '1× pro Kampf: 5 LP zahlen, um die Skill-Abklingzeit zurückzusetzen.'],
    ['Nietenpanzer', 'Jede Niete auf der Linie gibt +2 Block.'],
    ['Teufelspakt', 'Boss-Truhe: ein 2. Relikt nehmen, dafür +1 Fluch.'],
    ['Zweites Leben', '1× pro Lauf: tödlicher Schaden lässt dich mit 1 LP überleben.'],
  ]),
];
export const TREE_BY_ID: Record<string, TreeNodeDef> = Object.fromEntries(TREE.map((n) => [n.id, n]));

// ------------------------------------------------------------ Helden-Meisterschaft

export const MASTERY_XP = [0, 0, 100, 300, 600, 1000]; // Schwelle für Stufe 1..5
export const MASTERY_PERKS = ['', 'Grundstufe', 'Alternativer Startwürfel', 'Signatur-Startring', 'Skill −1 Abklingzeit', 'Gold-Skin, +5% Splitter'];

export function masteryLevel(xp: number) {
  let lv = 1;
  for (let i = 2; i <= 5; i++) if (xp >= MASTERY_XP[i]) lv = i;
  return lv;
}

const fc = (kind: Face['kind'], v = 0): Face => ({ kind, v });
/** Alternativer zweiter Startwürfel (Meisterschaft 2). */
export const ALT_DIE: Record<ArchetypeId, Face[]> = {
  rogue: [fc('atk', 4), fc('atk', 5), fc('blk', 5), fc('clover'), fc('gold', 4), fc('reroll')],
  assassin: [fc('atk', 5), fc('eye', 2), fc('bleed', 3), fc('nudge'), fc('atk', 4), fc('power', 2)],
  highroller: [fc('seven'), fc('seven'), fc('gold', 5), fc('clover'), fc('tiara', 4), fc('atk', 4)],
  alchemist: [fc('poison', 4), fc('vortex'), fc('heal', 4), fc('blk', 5), fc('poison', 3), fc('lock')],
  paladin: [fc('bash'), fc('blk', 7), fc('moon', 5), fc('heal', 4), fc('blk', 5), fc('lock')],
  pyro: [fc('bomb', 7), fc('fire', 6), fc('fire', 5), fc('blk', 5), fc('heal', 4), fc('nudge')],
  stormcaller: [fc('bolt', 6), fc('ice', 3), fc('bolt', 5), fc('blk', 5), fc('key'), fc('nudge')],
  astronomer: [fc('star', 20), fc('moon', 5), fc('power', 3), fc('atk', 5), fc('blk', 5), fc('lock')],
  jeweler: [fc('gem', 6), fc('xmult', 30), fc('tiara', 6), fc('blk', 5), fc('atk', 5), fc('lock')],
  bellringer: [fc('bell', 4), fc('bell', 3), fc('clover'), fc('blk', 5), fc('atk', 5), fc('nudge')],
  locksmith: [fc('key'), fc('key'), fc('lock'), fc('atk', 6), fc('blk', 5), fc('clover')],
  necro: [fc('skull', 3), fc('poison', 4), fc('bleed', 4), fc('blk', 5), fc('vortex'), fc('lock')],
  bomber: [fc('bomb', 8), fc('bomb', 6), fc('blk', 6), fc('heal', 4), fc('fire', 5), fc('nudge')],
  seer: [fc('eye', 3), fc('eye', 2), fc('atk', 5), fc('blk', 5), fc('nudge'), fc('reroll')],
};

/** Signatur-Startring (Meisterschaft 3). */
export const SIGNATURE_RING: Record<ArchetypeId, string> = {
  rogue: 'jadeRing', assassin: 'twinFang', highroller: 'luckySeven', alchemist: 'venomSignet', paladin: 'bulwark', pyro: 'fuseRing',
  stormcaller: 'stormRing', astronomer: 'starBand', jeweler: 'midasRing', bellringer: 'prismRing', locksmith: 'tinkerer',
  necro: 'spiked', bomber: 'fuseRing', seer: 'critCrown',
};

// ------------------------------------------------------------ Synergie-Tags & Set-Boni

export const RELIC_TAGS: Record<string, SynergyTag[]> = {
  whetstone: ['blade'], serrated: ['blade'], sharpMind: ['blade'], infinityEdge: ['blade'], midas: ['blade', 'gold'], thirdEye: ['blade'],
  lancet: ['blade', 'poison'], hemorrhage: ['poison', 'blade'], venom: ['poison', 'blade'],
  rivet: ['shield'], barricade: ['shield'], mirrorShield: ['shield'], thornMail: ['shield'], blastShield: ['shield', 'fire'], warChest: ['shield', 'gold'],
  gland: ['poison'], catalyst: ['poison'], philosopher: ['poison'], maelstrom: ['poison'],
  kindling: ['fire'], fuse: ['fire'], supernova: ['fire'], executioner: ['fire'],
  copperWire: ['storm'], stormRod: ['storm'], frostCharm: ['storm'], glacier: ['storm'],
  luckyCoin: ['gold', 'luck'], piggyBank: ['gold'], goldenGun: ['gold'], crownVault: ['gold'], jackpot: ['luck', 'gold'],
  gear: ['luck'], clamp: ['luck'], secondWind: ['luck'], cloverEngine: ['luck'], bell: ['luck'], echo: ['luck'], chronos: ['luck'], keyring: ['luck'],
  wildHeart: ['gem'], infuser: ['gem'], crown: ['gem'], ascendant: ['gem'], blackHole: ['gem'], starChart: ['gem'], bellRope: ['gem'],
  leech: ['shield'], nightcap: ['shield'], eclipse: ['shield'], loaded: ['blade'],
};
export const RING_TAGS: Record<string, SynergyTag[]> = {
  copperBand: ['blade'], twinFang: ['blade'], spiked: ['blade', 'poison'], starBand: ['blade'],
  bulwark: ['shield'], rubyBand: ['shield'], vampRing: ['shield'],
  venomSignet: ['poison'], bloodPact: ['poison'],
  fuseRing: ['fire'], glass: ['fire'], ironLoop: ['fire'], silverLoop: ['fire'],
  stormRing: ['storm'], frostBand: ['storm'], coil: ['storm'],
  midasRing: ['gold'], bountyRing: ['gold'], collector: ['gold'], kingRing: ['gold'],
  luckySeven: ['luck'], gamblerRing: ['luck'], oddRing: ['luck'], tinkerer: ['luck'], lastStand: ['luck'], phoenix: ['luck'],
  jadeRing: ['gem'], pairRing: ['gem'], critCrown: ['gem'], prismRing: ['gem'], infinity: ['gem'], ouroboros: ['gem'], singularity: ['gem'],
  goldenRatio: ['gem'], eternity: ['gem'], hourglass: ['gem'], minimalist: ['gem'], voidRing: ['gem'], alpha: ['blade'],
};

export type SetId = 'fire' | 'blade' | 'poison' | 'storm' | 'gold';
export const SETS: Record<SetId, { name: string; tags: SynergyTag[]; tiers: [string, string, string] }> = {
  fire: { name: 'Feuer', tags: ['fire'], tiers: ['Flammen-Grundwert +2', 'Bomben kosten keine LP', 'Echter Schaden ×1.5'] },
  blade: { name: 'Klinge', tags: ['blade'], tiers: ['+2 Start-Schärfe', 'Dolchhagel +1 Treffer', 'Blutung gibt Schärfe'] },
  poison: { name: 'Gift', tags: ['poison'], tiers: ['Gift-Grundwert +1', 'Gift tickt an Bossen doppelt', '15+ Gift: Gegner −25% Schaden'] },
  storm: { name: 'Sturm', tags: ['storm'], tiers: ['Blitzketten geben +1 Frost', 'Blitzketten +1 Treffer', 'Frost: Blitze ×1.5 Schaden'] },
  gold: { name: 'Gold & Juwel', tags: ['gold', 'gem'], tiers: ['+5 Gold pro Kampf', 'Juwelen +×0.1', 'Laden zahlt 10% Zinsen (max. 30)'] },
};
export const SET_STEPS = [3, 5, 7];

// ------------------------------------------------------------ Evolutionen (12)

export const EVOLUTIONS: EvolutionDef[] = [
  { id: 'evStarBomb', name: 'Sternenbombe', desc: 'Lunte + Supernova verschmelzen.', reqRelics: ['fuse', 'supernova'], cond: '3 Bombenketten in einem Kampf', resultType: 'relic', resultId: 'starBomb' },
  { id: 'evSkyCutter', name: 'Himmelsschneider', desc: 'Wetzstein + Sägeklinge verschmelzen.', reqRelics: ['whetstone', 'serrated'], cond: '25 Schärfe erreichen', resultType: 'relic', resultId: 'skyCutter' },
  { id: 'evAlloy', name: 'Legierungs-Reif', desc: 'Kupferreif + Eisenschlinge verschmelzen.', reqRings: ['copperBand', 'ironLoop'], cond: 'nebeneinander, ab Ebene 8', resultType: 'ring', resultId: 'alloyBand' },
  { id: 'evBasilisk', name: 'Basilisken-Herz', desc: 'Giftdrüse + Katalysator verschmelzen.', reqRelics: ['gland', 'catalyst'], cond: '30+ Gift am Gegner', resultType: 'relic', resultId: 'basiliskHeart' },
  { id: 'evPlatinum', name: 'Platin-7', desc: 'Glücks-7 (Stufe 3+) + Glücksmünze.', reqRelics: ['luckyCoin'], reqSymbol: { id: 'seven', minLv: 3 }, cond: '3 Jackpots im Lauf', resultType: 'relic', resultId: 'platinum7' },
  { id: 'evMirror', name: 'Endlos-Spiegel', desc: 'Echoring + Spiegelring verschmelzen.', reqRings: ['echo', 'mirrorRing'], cond: 'nebeneinander', resultType: 'ring', resultId: 'endlessMirror' },
  { id: 'evWinter', name: 'Ewiger Winter', desc: 'Frostamulett + Gletscher verschmelzen.', reqRelics: ['frostCharm', 'glacier'], cond: '3 Züge mit 6+ Frost', resultType: 'relic', resultId: 'eternalWinter' },
  { id: 'evChalice', name: 'Blutkelch', desc: 'Egelglas + Vampirring verschmelzen.', reqRelics: ['leech'], reqRings: ['vampRing'], cond: '50 LP durch Symbole heilen', resultType: 'relic', resultId: 'bloodChalice' },
  { id: 'evAtlas', name: 'Galaxien-Atlas', desc: 'Sternkarte + Aufsteigender Stern.', reqRelics: ['starChart', 'ascendant'], cond: '20 Kraft erreichen', resultType: 'relic', resultId: 'galaxyAtlas' },
  { id: 'evPerpetuum', name: 'Perpetuum Mobile', desc: 'Zahnrad + Klemme + Zweiter Atem.', reqRelics: ['gear', 'clamp', 'secondWind'], cond: 'alle 3 besitzen', resultType: 'relic', resultId: 'perpetuum' },
  { id: 'evDiamond', name: 'Diamantkanone', desc: 'Der Glaskanonen-Reif härtet aus.', reqRings: ['glass'], cond: '5 Kämpfe überleben', resultType: 'ring', resultId: 'diamondCannon' },
  { id: 'evSingularity', name: 'Singularitäts-Kern', desc: 'Das Schwarze Loch kollabiert.', reqRelics: ['blackHole'], cond: '0 Nieten im Deck', resultType: 'relic', resultId: 'singularityCore' },
];

/** Entwickelte Relikte behalten die Effekte ihrer Bestandteile (außer Perpetuum Mobile, das sie ersetzt). */
export const EVOLVED_INCLUDES: Record<string, string[]> = {
  starBomb: ['fuse', 'supernova', 'blastShield'],
  skyCutter: ['whetstone', 'serrated'],
  basiliskHeart: ['gland', 'catalyst'],
  platinum7: ['luckyCoin'],
  eternalWinter: ['frostCharm', 'glacier'],
  bloodChalice: ['leech'],
  galaxyAtlas: ['starChart', 'ascendant'],
  singularityCore: ['blackHole'],
  perpetuum: [],
};

/** Relikte inkl. der von Evolutionen geerbten Effekte. */
export function effectiveRelics(relics: string[]): string[] {
  const out = [...relics];
  for (const r of relics) for (const inc of EVOLVED_INCLUDES[r] ?? []) if (!out.includes(inc)) out.push(inc);
  return out;
}
