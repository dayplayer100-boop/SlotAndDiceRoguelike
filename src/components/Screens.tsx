import { useEffect, useState, type ReactNode } from 'react';
import { Sprite } from '../art/Sprite';
import {
  ARCHETYPES, ARCHETYPE_ORDER, BLIGHTS, FACE_INFO, META_UPGRADES, PACK_TIERS, RARITY, RARITY_COLOR, RELICS, SYMBOLS,
} from '../game/data';
import { computeScore, endlessScaling, fusableSymbols, hasNode, isBossFloor, loopOf, shardsFor, shopRerollPrice, stageName, type Action } from '../game/engine';
import { fmt, fmtMult } from '../game/format';
import type { GameState, Meta, PackKind, PackOption, Run, ShopItem } from '../game/types';
import { BuildInfo, MasteryInfo } from './Progression';
import { FaceTile, faceText, Modal, RelicIcon, Title } from './common';
import { RingIcon, RingRail } from './Rings';
import { RINGS } from '../game/rings';
import { sfx } from '../game/sfx';

type D = (a: Action) => void;

function Center({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center gap-8 overflow-y-auto px-6 py-3">{children}</div>;
}

// ================================================================= menu

export function MenuView({ state, dispatch, onHelp, onLicense, onContinue, onSettings, updateBadge }: { state: GameState; dispatch: D; onHelp: () => void; onLicense: () => void; onContinue: () => void; onSettings: () => void; updateBadge: boolean }) {
  const m = state.meta;
  const [arch, setArch] = useState(m.unlockedArchetypes[m.unlockedArchetypes.length - 1]);
  const [asc, setAsc] = useState(m.maxAscension);
  const [confirm, setConfirm] = useState(false);
  const run = state.run;
  const hasRun = !!run && !run.summary;
  const nextTier = PACK_TIERS[m.packTier + 1];
  const vitCost = META_UPGRADES.vitalityCost(m.vitality);

  const start = () => {
    if (hasRun && !confirm) return setConfirm(true);
    if (hasRun) dispatch({ type: 'abandonRun' });
    if (run) dispatch({ type: 'toMenu' });
    dispatch({ type: 'startRun', archetype: arch, ascension: asc });
    setConfirm(false);
    onContinue();
  };

  return (
    <div className="grid h-full grid-cols-[1fr_1.35fr] gap-5 overflow-hidden px-5 py-4">
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
        <div className="flex items-center gap-3">
          <Sprite name="slotmachine" size={56} className="bob" />
          <div>
            <h1 className="font-pixel text-[22px] leading-tight text-gold text-outline">REEL<br />ROGUE</h1>
            <p className="mt-1 text-[10px] text-white/60">Würfel • Walzen • Dolche • Endlos</p>
          </div>
        </div>
        {hasRun && run && (
          <button className="px-btn btn-green glow text-left" onClick={onContinue}>
            ▶ WEITER — {ARCHETYPES[run.archetype].name.toUpperCase()} · EBENE {run.floor} · {stageName(run.floor).toUpperCase()}
          </button>
        )}
        <div className="px-panel flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between">
            <span className="font-pixel text-[9px]">AUFSTIEG</span>
            <div className="flex items-center gap-2">
              <button className="px-btn btn-dark px-3 py-1.5" disabled={asc <= 0} onClick={() => setAsc(asc - 1)}>−</button>
              <span className="w-8 text-center font-pixel text-[14px] text-blood">{asc}</span>
              <button className="px-btn btn-dark px-3 py-1.5" disabled={asc >= m.maxAscension} onClick={() => setAsc(asc + 1)}>+</button>
            </div>
          </div>
          <p className="text-[10px] leading-tight text-white/55">
            Gegner +{asc * 12}% LP, +{Math.floor(asc / 2)} Schaden{asc >= 3 ? ', teurerer Laden' : ''}{asc >= 4 ? ', Niete auf jeder Walze' : ''}{asc >= 5 ? ', −6 max. LP' : ''}. Splitter +{asc * 15}%.
          </p>
          <div className="flex gap-2">
            <button className="px-btn flex-1 text-[12px]" onClick={start}>{confirm ? 'LAUF AUFGEBEN & STARTEN?' : '▶ NEUER LAUF'}</button>
            <button className="px-btn btn-violet text-[11px]" onClick={onLicense}>LIZENZ</button>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center text-[9px] text-white/55">
          {[['LÄUFE', m.runs], ['BESTE EBENE', m.bestFloor], ['BESTE KETTE', m.bestCombo], ['PRESTIGE', m.prestiges]].map(([k, v]) => (
            <div key={k as string} className="bg-ink py-1.5"><div className="font-pixel text-[11px] text-white">{v}</div>{k}</div>
          ))}
        </div>
        <div className="flex gap-2">
          <button className="px-btn btn-dark flex-1" onClick={onHelp}>? ANLEITUNG</button>
          <button className="px-btn btn-dark relative flex-1" onClick={onSettings}>
            <span className="inline-flex items-center gap-1.5"><Sprite name="gear" size={12} /> EINSTELLUNGEN</span>
            {updateBadge && <span className="blink absolute -right-1 -top-2 bg-gold px-1 font-pixel text-[6px] text-ink">UPDATE</span>}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <span className="font-pixel text-[9px]">WÄHLE DEINEN HELDEN</span>
          <span className="flex items-center gap-1 font-pixel text-[10px] text-cyan"><Sprite name="shard" size={14} /> {m.shards}</span>
        </div>
        <div className="flex shrink-0 gap-3 overflow-x-auto px-1 pt-1 pb-2">
          {ARCHETYPE_ORDER.map((id) => {
            const a = ARCHETYPES[id];
            const unlocked = m.unlockedArchetypes.includes(id);
            const sel = arch === id && unlocked;
            return (
              <button
                key={id}
                onClick={() => (unlocked ? setArch(id) : m.shards >= a.cost && dispatch({ type: 'buyMeta', what: 'archetype', id }))}
                className="flex w-[118px] shrink-0 flex-col items-center gap-1 bg-plum2 p-2 text-center"
                style={{ boxShadow: `0 0 0 3px ${sel ? '#fee761' : '#140c1c'}` }}
              >
                <span className={unlocked ? '' : 'opacity-30 grayscale'}><Sprite name={a.sprite} tint={(m.heroMastery[id]?.lv ?? 1) >= 5 ? 'gold' : null} size={44} /></span>
                {unlocked && <span className="font-pixel text-[6px] text-gold">MEISTER {m.heroMastery[id]?.lv ?? 1}</span>}
                <span className="font-pixel text-[7px] text-white">{a.name.toUpperCase()}</span>
                <span className="text-[9px] leading-tight text-white/55">{a.desc}</span>
                {!unlocked && (
                  <span className={`flex items-center gap-1 font-pixel text-[7px] ${m.shards >= a.cost ? 'text-cyan' : 'text-white/40'}`}>
                    <Sprite name="shard" size={10} /> {a.cost} FREISCHALTEN
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {m.unlockedArchetypes.includes(arch) && <MasteryInfo meta={m} hero={arch} dispatch={dispatch} />}
        <div className="px-panel flex shrink-0 flex-col gap-2.5 p-3">
          <span className="font-pixel text-[9px] text-cyan">PRESTIGE-VERBESSERUNGEN</span>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-pixel text-[8px]">BOOSTER-POOL: {PACK_TIERS[m.packTier].name.toUpperCase()}</div>
              <div className="text-[9px] text-white/55">Silber: epische Relikte, Juwelen/7en/Schädel, ×MULTI-Seiten. Gold: mythische Relikte, Top-Seiten.</div>
            </div>
            <button className="px-btn btn-violet shrink-0" disabled={!nextTier || m.shards < nextTier.cost} onClick={() => dispatch({ type: 'buyMeta', what: 'tier' })}>
              {nextTier ? `${nextTier.name.toUpperCase()} ${nextTier.cost}` : 'MAX'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-pixel text-[8px]">VITALITÄT {m.vitality}/{META_UPGRADES.vitalityMax}</div>
              <div className="text-[9px] text-white/55">+5 max. LP für jeden Helden.</div>
            </div>
            <button className="px-btn btn-violet shrink-0" disabled={m.vitality >= META_UPGRADES.vitalityMax || m.shards < vitCost} onClick={() => dispatch({ type: 'buyMeta', what: 'vitality' })}>
              {m.vitality >= META_UPGRADES.vitalityMax ? 'MAX' : `+5 LP ${vitCost}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ================================================================= reward / crossroads / path / boss

const PACK_LABEL: Record<PackKind, string> = { dice: 'WÜRFEL', reel: 'WALZEN', relic: 'RELIKT', mythic: 'MYTHISCHER', ring: 'RING' };

export function RewardView({ run, dispatch }: { run: Run; dispatch: D }) {
  const r = run.reward!;
  const packName = r.freePack ? PACK_LABEL[r.freePack] : '';
  return (
    <Center>
      <Sprite name="coin" size={96} className="bob" />
      <div className="flex w-72 flex-col gap-3">
        <Title className="text-[18px]">SIEG!</Title>
        <div className="px-panel flex flex-col gap-2 p-3 font-pixel text-[10px]">
          <span className="flex items-center gap-2 text-gold"><Sprite name="coin" size={16} /> +{fmt(r.gold)} GOLD</span>
          {r.freePack && <span className={`flex items-center gap-2 ${r.freePack === 'mythic' ? 'text-gold2 blink' : 'text-violet'}`}><Sprite name="pack" size={16} /> GRATIS {packName}-BOOSTER</span>}
        </div>
        <button className="px-btn glow text-[12px]" onClick={() => dispatch({ type: 'collectReward' })}>EINSAMMELN</button>
      </div>
    </Center>
  );
}

function NodeCard({ sprite, title, desc, onClick, accent, disabled }: { sprite: string; title: string; desc: string; onClick: () => void; accent: string; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="card-in flex w-44 flex-col items-center gap-2 bg-plum2 p-3 text-center disabled:opacity-40" style={{ boxShadow: `0 0 0 3px #140c1c, 0 0 0 6px ${accent}, 0 9px 0 rgba(0,0,0,.4)` }}>
      <Sprite name={sprite} size={56} />
      <span className="font-pixel text-[9px]" style={{ color: accent }}>{title}</span>
      <span className="text-[10px] leading-tight text-white/65">{desc}</span>
    </button>
  );
}

export function CrossroadsView({ run, dispatch }: { run: Run; dispatch: D }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
      <Title className="text-[14px]">WEGGABELUNG — EBENE {run.floor} GESCHAFFT</Title>
      <div className="flex gap-6">
        <NodeCard sprite="shop" title="SCHWARZMARKT" desc="Booster-Packs, Würfel-Upgrades, Walzen ausdünnen, Heilung." accent="#feae34" onClick={() => dispatch({ type: 'visit', node: 'shop' })} />
        <NodeCard sprite="anvil" title="RAST / SCHMIEDE" desc="35% heilen, ODER zwei Würfel verschmelzen, ODER 2 Symbole zu +50% Stufe verschmelzen." accent="#f77622" onClick={() => dispatch({ type: 'visit', node: 'forge' })} />
        <NodeCard sprite="arrows" title="WEITERZIEHEN" desc="Direkt zur nächsten Begegnung." accent="#8b8b9b" onClick={() => dispatch({ type: 'skipNode' })} />
      </div>
    </div>
  );
}

export function PathView({ run, dispatch }: { run: Run; dispatch: D }) {
  const next = run.floor + 1;
  const boss = isBossFloor(next);
  const loop = loopOf(next);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 px-6">
      <Title className="text-[14px]">EBENE {next} · {stageName(next).toUpperCase()}</Title>
      {loop > 0 && (
        <span className="text-[10px] text-blood">Endlos-Skalierung: LP {fmtMult(endlessScaling(loop).hp)} · SCHADEN {fmtMult(endlessScaling(loop).dmg)}{(next - 1) % 5 === 0 ? ' · ein neuer FLUCH wartet' : ''}</span>
      )}
      <div className="flex gap-6">
        {boss ? (
          <NodeCard sprite="devil" title="BOSS" desc="Der Akt-Boss versperrt den Weg. Relikt-Booster bei Sieg." accent="#e43b44" onClick={() => dispatch({ type: 'nextFight', elite: false })} />
        ) : (
          <>
            <NodeCard sprite="skullEnemy" title="KAMPF" desc="Normaler Kampf. Gratis Würfel- oder Walzen-Booster." accent="#63c74d" onClick={() => dispatch({ type: 'nextFight', elite: false })} />
            <NodeCard sprite="dragon" title="ELITE (RISIKO)" desc="Viel härterer Kampf — garantiert MYTHISCHER Booster." accent="#c050ff" onClick={() => dispatch({ type: 'nextFight', elite: true })} />
          </>
        )}
      </div>
    </div>
  );
}

export function BossClearedView({ run, dispatch }: { run: Run; dispatch: D }) {
  const score = computeScore(run);
  const final = run.floor >= 15;
  const shards = shardsFor(score, run.ascension, final ? 'victory' : 'prestige');
  return (
    <Center>
      <Sprite name="crown" size={110} className="bob" />
      <div className="flex w-96 flex-col gap-3">
        <Title className="text-[16px]">{final ? (run.endless ? `SCHLEIFE ${loopOf(run.floor)} BEZWUNGEN!` : 'DIE BANK FÄLLT!') : 'BOSS BESIEGT!'}</Title>
        <p className="text-[11px] text-white/70">
          {final
            ? 'Jetzt auszahlen für ×2 Splitter — oder ab in den ENDLOSMODUS: Gegner-LP ×2.2, Schaden ×1.35 und ein neuer Fluch pro Schleife — für immer.'
            : 'Jetzt Prestige nehmen und den Lauf sichern — oder tiefer gehen für mehr Ausbeute (wenn du überlebst).'}
        </p>
        <div className="px-panel flex items-center gap-2 p-3 font-pixel text-[10px] text-cyan">
          <Sprite name="shard" size={16} /> {final ? 'AUSZAHLUNG' : 'PRESTIGE'}: {shards} SPLITTER
        </div>
        <div className="flex gap-3">
          <button className="px-btn btn-violet flex-1" onClick={() => dispatch({ type: 'prestige' })}>{final ? 'AUSZAHLEN & PRESTIGE' : 'PRESTIGE'}</button>
          <button className="px-btn btn-red flex-1" onClick={() => dispatch({ type: 'continueRun' })}>{final ? (run.endless ? 'NÄCHSTE SCHLEIFE ▶' : 'ENDLOSMODUS ▶') : 'WEITER ▶'}</button>
        </div>
      </div>
    </Center>
  );
}

export function SummaryView({ run, dispatch }: { run: Run; dispatch: D }) {
  const s = run.summary!;
  const dead = s.result === 'death';
  const rows: [string, string | number][] = [
    ['Held', ARCHETYPES[s.archetype].name],
    ['Ascension', s.ascension],
    ['Erreichte Ebene', `${s.floor} (${stageName(s.floor)})`],
    ['Längste Kombokette', s.stats.highestCombo],
    ['Höchster Schaden pro Auslösung', fmt(s.stats.highestHit)],
    ['Höchster MULTI', fmtMult(s.stats.highestMult)],
    ['Kritische Ausbrüche', s.stats.crits],
    ['Verursachter Schaden', fmt(s.stats.damageDealt)],
    ['Gegner / Bosse', `${s.stats.enemiesKilled} / ${s.stats.bossesKilled}`],
    ['Verdientes Gold', fmt(s.stats.goldEarned)],
    ['Züge', s.stats.turns],
    ['Meisterschafts-EP', `+${s.masteryXp ?? 0}`],
    ['Score', fmt(s.score)],
  ];
  return (
    <div className="grid h-full grid-cols-[1fr_1.3fr] gap-5 px-6 py-4">
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <Sprite name={dead ? 'skull' : 'crown'} size={88} className="bob" />
        <Title className={`text-[20px] ${dead ? '!text-blood' : ''}`}>{dead ? 'GAME OVER' : s.result === 'victory' ? 'AUSGEZAHLT!' : 'PRESTIGE!'}</Title>
        {s.killedBy && <p className="text-[11px] text-white/60">Besiegt von: {s.killedBy}</p>}
        <div className="px-panel flex flex-col items-center gap-1 px-6 py-3">
          <span className="flex items-center gap-2 font-pixel text-[16px] text-cyan"><Sprite name="shard" size={20} /> +{s.shards}</span>
          <span className="text-[10px] text-white/55">Prestige-Splitter gesichert</span>
          {s.ascensionUnlocked !== null && <span className="font-pixel text-[8px] text-blood">AUFSTIEG {s.ascensionUnlocked} FREIGESCHALTET!</span>}
        </div>
        <button className="px-btn w-56 text-[12px]" onClick={() => dispatch({ type: 'toMenu' })}>ZURÜCK ZUM MENÜ</button>
      </div>
      <div className="px-panel min-h-0 overflow-y-auto px-4 py-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b border-white/5 py-1.5 text-[11px]">
            <span className="text-white/55">{k}</span>
            <span className="font-pixel text-[9px]">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ================================================================= shop & forge

const SHOP_INFO: Record<ShopItem['id'], { sprite: string; name: string; desc: string }> = {
  dicePack: { sprite: 'die', name: 'WÜRFEL-BOOSTER', desc: 'Wähle 1 von 3 Würfelseiten' },
  reelPack: { sprite: 'reel', name: 'WALZEN-BOOSTER', desc: 'Wähle 1 von 3 Walzensymbolen' },
  relicPack: { sprite: 'pack', name: 'RELIKT-BOOSTER', desc: 'Wähle 1 von 3 Relikten' },
  upgradeDie: { sprite: 'xmult', name: 'WÜRFEL VERBESSERN', desc: 'Alle Seiten +1 (×MULTI +10%), leere → ANG 3' },
  removeSymbol: { sprite: 'blank', name: 'WALZE AUSDÜNNEN', desc: 'Entferne ein Symbol von einer Walze' },
  heal: { sprite: 'heart', name: 'TRANK', desc: 'Heilt 30% der max. LP' },
  newDie: { sprite: 'die', name: 'EXTRA-WÜRFEL', desc: 'Neuer Basiswürfel (max. 4)' },
  ringPack: { sprite: 'ring', name: 'RING-BOOSTER', desc: 'Wähle 1 von 3 Ringen' },
  ringSlot: { sprite: 'emptySlot', name: 'RINGPLATZ', desc: '+1 Ringplatz (max. 6)' },
  pedestal1: { sprite: 'ring', name: 'RING', desc: '' },
  pedestal2: { sprite: 'ring', name: 'RING', desc: '' },
  cleanse: { sprite: 'skull', name: 'FLUCHBRECHER', desc: 'Entfernt einen zufälligen Fluch' },
};

export function ShopView({ run, meta, dispatch }: { run: Run; meta: Meta; dispatch: D }) {
  const rerollPrice = hasNode(meta, 'T2') && !run.counters.shopRerolled ? 0 : shopRerollPrice(run);
  return (
    <div className="grid h-full grid-cols-[1.5fr_1fr] gap-5 px-5 py-3">
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <Sprite name="shop" size={36} />
          <Title className="text-[14px]">SCHWARZMARKT</Title>
        </div>
        <div className="grid min-h-0 grid-cols-5 gap-3 overflow-y-auto p-1">
          {run.shop.filter((it) => !it.ring).map((it) => {
            const info = SHOP_INFO[it.id];
            const afford = run.gold >= it.price;
            return (
              <button
                key={it.id}
                disabled={it.sold || !afford || (it.id === 'heal' && run.hp >= run.maxHp)}
                onClick={() => dispatch({ type: 'buy', item: it.id })}
                className="flex flex-col items-center gap-1 bg-plum2 p-2 text-center active:translate-y-0.5 disabled:opacity-40"
                style={{ boxShadow: '0 0 0 3px #140c1c, 0 5px 0 rgba(0,0,0,.4)' }}
              >
                <Sprite name={info.sprite} size={36} />
                <span className="font-pixel text-[7px]">{info.name}</span>
                <span className="text-[9px] leading-tight text-white/55">{info.desc}</span>
                <span className={`font-pixel text-[8px] ${afford ? 'text-gold' : 'text-blood'}`}>{it.sold ? 'VERKAUFT' : `${fmt(it.price)}G`}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-stretch gap-3">
          <span className="flex items-center font-pixel text-[7px] leading-tight text-gold">RING-<br />SOCKEL</span>
          {run.shop.filter((it) => it.ring).map((it) => {
            const def = RINGS[it.ring!];
            const afford = run.gold >= it.price;
            return (
              <button key={it.id} disabled={it.sold || !afford} onClick={() => dispatch({ type: 'buy', item: it.id })}
                className="flex flex-1 items-center gap-2 bg-plum2 p-2 text-left disabled:opacity-40"
                style={{ boxShadow: `0 0 0 3px #140c1c, 0 0 0 5px ${RARITY_COLOR[def.rarity]}` }}>
                <RingIcon ring={it.ring!} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="block font-pixel text-[7px]" style={{ color: RARITY_COLOR[def.rarity] }}>{def.name.toUpperCase()}</span>
                  <span className="block text-[9px] leading-tight text-white/60">{def.desc}</span>
                </span>
                <span className={`font-pixel text-[8px] ${afford ? 'text-gold' : 'text-blood'}`}>{it.sold ? 'VERKAUFT' : `${fmt(it.price)}G`}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-auto flex gap-3">
          <button className="px-btn btn-dark w-44 text-[9px]" disabled={run.gold < rerollPrice} onClick={() => dispatch({ type: 'rerollShop' })}>
            NEU AUSLEGEN {rerollPrice > 0 ? `${rerollPrice}G` : 'GRATIS'}
          </button>
          <button className="px-btn btn-red flex-1 text-[11px]" onClick={() => dispatch({ type: 'leaveShop' })}>VERLASSEN ▶</button>
        </div>
      </div>
      <Loadout run={run} dispatch={dispatch} />
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

export function ForgeView({ run, meta, dispatch }: { run: Run; meta: Meta; dispatch: D }) {
  const fusable = fusableSymbols(run);
  const extra = hasNode(meta, 'T6') && run.forgeUsed && !run.counters.forgeExtra;
  return (
    <div className="grid h-full grid-cols-[1.5fr_1fr] gap-5 px-5 py-3">
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <Sprite name="anvil" size={36} />
          <Title className="text-[14px]">RAST & SCHMIEDE</Title>
          <span className="text-[10px] text-white/55">{run.forgeUsed ? 'Das Feuer glimmt nur noch…' : 'Wähle EINES.'}</span>
        </div>
        <div className="flex gap-4">
          <NodeCard sprite="heart" title="RASTEN" desc={`${hasNode(meta, 'M6') ? 56 : 35}% heilen (${Math.ceil(run.maxHp * 0.35 * (hasNode(meta, 'M6') ? 1.6 : 1))} LP).`} accent="#ff6b97" disabled={run.forgeUsed} onClick={() => dispatch({ type: 'forgeRest' })} />
          <NodeCard sprite="die" title="WÜRFEL VERSCHMELZEN" desc="Zwei Würfel vereinen: beste Seite je Position, jeweils +1. Bündelt Kraft." accent="#2ce8f5" disabled={run.forgeUsed || run.dice.length < 2} onClick={() => dispatch({ type: 'forgeFuseDice' })} />
          <NodeCard sprite="gem" title="SYMBOLE VERSCHMELZEN" desc="2 Kopien eines Symbols einschmelzen → Symbol +50% Stärke für den Lauf (dünnt Walzen aus!)." accent="#63c74d" disabled={run.forgeUsed || fusable.length === 0} onClick={() => dispatch({ type: 'forgeFuseSymbol' })} />
        </div>
        {extra && <button className="px-btn btn-violet text-[10px]" disabled={run.gold < 10} onClick={() => dispatch({ type: 'forgeExtra' })}>SCHMIEDEPASS: 2. AKTION FÜR 10G</button>}
        <button className="px-btn btn-red mt-auto text-[11px]" onClick={() => dispatch({ type: 'leaveForge' })}>VERLASSEN ▶</button>
      </div>
      <Loadout run={run} dispatch={dispatch} />
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

export function Loadout({ run, dispatch }: { run: Run; dispatch?: D }) {
  const levels = Object.entries(run.symLevels).filter(([, v]) => (v ?? 0) > 0);
  return (
    <div className="px-panel flex min-h-0 flex-col gap-2 overflow-y-auto p-3">
      {dispatch && (
        <>
          <span className="font-pixel text-[8px] text-white/60">RINGLEISTE — TIPPEN: UMSORTIEREN / VERKAUFEN</span>
          <div className="pt-3"><RingRail run={run} dispatch={dispatch} fx={[]} compact /></div>
        </>
      )}
      <span className="font-pixel text-[8px] text-white/60">WÜRFEL</span>
      {run.dice.map((d) => (
        <div key={d.id} className="flex gap-1">
          {d.faces.map((fc, i) => (
            <span key={i} className="bg-[#efe9f6]" style={{ boxShadow: '0 0 0 2px #140c1c' }}><FaceTile face={fc} size={30} /></span>
          ))}
          {d.level > 0 && <span className="self-center font-pixel text-[7px] text-gold">+{d.level}</span>}
        </div>
      ))}
      <span className="mt-1 font-pixel text-[8px] text-white/60">WALZEN</span>
      {run.reels.map((r) => (
        <div key={r.id} className="flex flex-wrap gap-0.5 bg-ink p-1">
          {r.strip.map((s, i) => <Sprite key={i} name={s} size={18} />)}
        </div>
      ))}
      {levels.length > 0 && (
        <div className="flex flex-wrap gap-2 text-[9px]">
          {levels.map(([s, v]) => <span key={s} className="flex items-center gap-1 text-mint"><Sprite name={s} size={14} /> ST{v}</span>)}
        </div>
      )}
      {run.relics.length > 0 && (
        <>
          <span className="mt-1 font-pixel text-[8px] text-white/60">RELIKTE</span>
          <div className="flex flex-wrap gap-1.5">{run.relics.map((r) => <RelicIcon key={r} id={r} size={18} />)}</div>
        </>
      )}
    </div>
  );
}

// ================================================================= booster pack (foil tear)

function optionView(o: PackOption) {
  if (o.kind === 'face') return { sprite: FACE_INFO[o.face.kind].sprite, title: faceText(o.face), desc: FACE_INFO[o.face.kind].desc, color: '#f4f4f4', face: o.face };
  if (o.kind === 'symbol') return { sprite: o.sym, title: `${o.count}× ${SYMBOLS[o.sym].name.toUpperCase()}`, desc: SYMBOLS[o.sym].desc, color: SYMBOLS[o.sym].color };
  if (o.kind === 'ring') {
    const g = RINGS[o.ring];
    return { sprite: 'ring', ring: o.ring, title: g.name.toUpperCase(), desc: g.desc, color: RARITY_COLOR[g.rarity], rarity: `${RARITY[g.rarity]}er Ring` };
  }
  const r = RELICS[o.relic];
  return { sprite: r.sprite, title: r.name.toUpperCase(), desc: r.desc, color: RARITY_COLOR[r.rarity], rarity: RARITY[r.rarity] };
}

export function PackView({ run, meta, dispatch }: { run: Run; meta: Meta; dispatch: D }) {
  const pack = run.pack!;
  const canRerollPack = hasNode(meta, 'T3') && !run.flags.packRerolled && !run.flags.devilSecond;
  const [stage, setStage] = useState<'sealed' | 'tearing' | 'open'>('sealed');
  const [sparks, setSparks] = useState<{ id: number; dx: number; dy: number; c: string }[]>([]);
  const sig = JSON.stringify(pack.options);
  useEffect(() => setStage('sealed'), [sig]);
  const tear = () => {
    if (stage !== 'sealed') return;
    setStage('tearing');
    sfx.tear();
    const cols = ['#fee761', '#2ce8f5', '#c050ff', '#ff6b97', '#63c74d'];
    setSparks(Array.from({ length: 26 }, (_, i) => ({ id: i, dx: (Math.random() - 0.5) * 320, dy: (Math.random() - 0.8) * 220, c: cols[i % cols.length] })));
    setTimeout(() => setStage('open'), 850);
  };
  const label = PACK_LABEL[pack.kind];
  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-4 px-6">
      {stage !== 'open' ? (
        <>
          <Title className="text-[13px]">{label}-BOOSTER — TIPPEN ZUM AUFREISSEN</Title>
          <button onClick={tear} className={`relative h-[210px] w-[150px] ${stage === 'sealed' ? 'pack-wiggle' : ''}`}>
            <div className={`absolute inset-0 ${stage === 'tearing' ? 'pack-drop' : ''}`}>
              <div className="foil absolute inset-0" style={{ boxShadow: '0 0 0 3px #140c1c, 0 8px 0 rgba(0,0,0,.5)' }} />
              <div className="foil-sheen absolute inset-0" />
              <div className="absolute inset-x-3 top-12 bottom-6 flex flex-col items-center justify-center gap-2 bg-ink/85" style={{ boxShadow: '0 0 0 3px #140c1c' }}>
                <Sprite name={pack.kind === 'dice' ? 'die' : pack.kind === 'reel' ? 'reel' : pack.kind === 'mythic' ? 'crown' : pack.kind === 'ring' ? 'ring' : 'pack'} tint={pack.kind === 'ring' ? 'ring:Yy:R' : null} size={48} />
                <span className="font-pixel text-[9px] text-gold2">{label}</span>
                <span className="font-pixel text-[6px] text-white/60">BOOSTER × 3</span>
              </div>
            </div>
            <div className={`absolute inset-x-0 top-0 h-9 ${stage === 'tearing' ? 'tear-strip' : ''}`}>
              <div className="foil absolute inset-0" style={{ boxShadow: '0 0 0 3px #140c1c' }} />
              <div className="absolute inset-x-0 bottom-0 border-b-[3px] border-dashed border-ink" />
              <span className="absolute inset-0 flex items-center justify-center font-pixel text-[7px] text-ink">✂ REISSEN ✂</span>
            </div>
            {stage === 'tearing' && sparks.map((p) => (
              <span key={p.id} className="particle left-1/2 top-6" style={{ background: p.c, ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px` }} />
            ))}
          </button>
          <button className="px-btn btn-dark" onClick={() => dispatch({ type: 'skipPack' })}>ÜBERSPRINGEN</button>
        </>
      ) : (
        <>
          <Title className="text-[13px]">{run.flags.devilSecond ? 'TEUFELSPAKT: 2. RELIKT = +1 FLUCH' : 'WÄHLE EINE KARTE'}</Title>
          <div className="flex gap-5" style={{ perspective: 900 }}>
            {pack.options.map((o, i) => {
              const v = optionView(o);
              return (
                <button
                  key={i}
                  className="card-in flex w-48 flex-col items-center gap-2 bg-plum2 p-3 text-center"
                  style={{ animationDelay: `${i * 150}ms`, boxShadow: `0 0 0 3px #140c1c, 0 0 0 6px ${v.color}, 0 10px 0 rgba(0,0,0,.45)` }}
                  onClick={() => dispatch({ type: 'pickOption', index: i })}
                >
                  {'rarity' in v && <span className="font-pixel text-[7px]" style={{ color: v.color }}>{v.rarity?.toUpperCase()}</span>}
                  {'ring' in v && v.ring ? <RingIcon ring={v.ring} size={56} /> : 'face' in v && v.face ? <span className="bg-[#efe9f6] p-1" style={{ boxShadow: '0 0 0 3px #140c1c' }}><FaceTile face={v.face} size={54} /></span> : <Sprite name={v.sprite} size={56} />}
                  <span className="font-pixel text-[8px]" style={{ color: v.color }}>{v.title}</span>
                  <span className="text-[10px] leading-tight text-white/70">{v.desc}</span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-3">
            {canRerollPack && <button className="px-btn btn-violet" onClick={() => dispatch({ type: 'rerollPack' })}>NEU WÜRFELN (1×)</button>}
            <button className="px-btn btn-dark" onClick={() => dispatch({ type: 'skipPack' })}>{run.flags.devilSecond ? 'NEIN DANKE' : 'ÜBERSPRINGEN'}</button>
          </div>
        </>
      )}
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

// ================================================================= pending choice modal

function PendingModal({ run, dispatch }: { run: Run; dispatch: D }) {
  const p = run.pending;
  if (!p) return null;
  const cancel = () => dispatch({ type: 'cancelPending' });
  let title = '';
  let body: ReactNode = null;
  const dieRow = (filter?: (id: string) => boolean) =>
    run.dice.filter((d) => !filter || filter(d.id)).map((d) => (
      <button key={d.id} className="flex gap-1 bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseDie', dieId: d.id })}>
        {d.faces.map((fc, i) => <span key={i} className="bg-[#efe9f6]" style={{ boxShadow: '0 0 0 2px #140c1c' }}><FaceTile face={fc} size={34} /></span>)}
      </button>
    ));
  if ((p.kind === 'faceTarget' && !p.dieId) || p.kind === 'upgradeDie') {
    title = p.kind === 'upgradeDie' ? 'WELCHEN WÜRFEL VERBESSERN?' : `${faceText(p.face)} ZU WELCHEM WÜRFEL?`;
    body = dieRow();
  } else if (p.kind === 'fuseDice') {
    title = p.first ? 'MIT WELCHEM WÜRFEL VERSCHMELZEN? (WIRD VERBRAUCHT)' : 'VERSCHMELZEN: WÜRFEL ZUM BEHALTEN WÄHLEN';
    body = dieRow((id) => id !== p.first);
  } else if (p.kind === 'faceTarget') {
    const die = run.dice.find((d) => d.id === p.dieId)!;
    title = `WELCHE SEITE DURCH ${faceText(p.face)} ERSETZEN?`;
    body = (
      <div className="grid grid-cols-6 gap-2">
        {die.faces.map((fc, i) => (
          <button key={i} className="flex items-center justify-center bg-[#efe9f6] p-1 active:translate-y-0.5" style={{ boxShadow: '0 0 0 3px #140c1c' }} onClick={() => dispatch({ type: 'chooseFace', faceIndex: i })}>
            <FaceTile face={fc} size={44} />
          </button>
        ))}
      </div>
    );
  } else if (p.kind === 'symbolTarget' || (p.kind === 'removeSymbol' && !p.reelId)) {
    title = p.kind === 'symbolTarget' ? `${p.count}× ${SYMBOLS[p.sym].name.toUpperCase()} AUF WELCHE WALZE?` : 'VON WELCHER WALZE EIN SYMBOL ENTFERNEN?';
    body = run.reels.map((r, ri) => (
      <button key={r.id} className="flex flex-wrap items-center gap-0.5 bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseReel', reelId: r.id })}>
        <span className="mr-2 font-pixel text-[8px] text-white/50">#{ri + 1}</span>
        {r.strip.map((s, i) => <Sprite key={i} name={s} size={22} />)}
      </button>
    ));
  } else if (p.kind === 'removeSymbol') {
    const reel = run.reels.find((r) => r.id === p.reelId)!;
    title = 'TIPPE DAS SYMBOL ZUM ENTFERNEN';
    body = (
      <div className="flex flex-wrap gap-2">
        {reel.strip.map((s, i) => (
          <button key={i} disabled={reel.strip.length <= 3} className="bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseSymbol', index: i })}>
            <Sprite name={s} size={30} />
          </button>
        ))}
      </div>
    );
  } else if (p.kind === 'ringReplace') {
    title = `RINGLEISTE VOLL — WELCHEN RING DURCH ${RINGS[p.ring].name.toUpperCase()} ERSETZEN? (ALTER WIRD VERKAUFT)`;
    body = (
      <div className="flex flex-wrap gap-2">
        {run.rings.map((r, i) => (
          <button key={r.uid} className="flex w-28 flex-col items-center gap-1 bg-ink p-2 text-center active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseRingReplace', index: i })}>
            <RingIcon ring={r.key} size={30} />
            <span className="font-pixel text-[6px]" style={{ color: RARITY_COLOR[RINGS[r.key].rarity] }}>{RINGS[r.key].name.toUpperCase()}</span>
          </button>
        ))}
      </div>
    );
  } else if (p.kind === 'fuseSymbol') {
    title = 'WELCHES SYMBOL 2× EINSCHMELZEN? (+50% STÄRKE)';
    body = (
      <div className="flex flex-wrap gap-2">
        {fusableSymbols(run).map((s) => (
          <button key={s} className="flex flex-col items-center gap-1 bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseSymType', sym: s })}>
            <Sprite name={s} size={30} />
            <span className="font-pixel text-[6px]">LV{run.symLevels[s] ?? 0}→{(run.symLevels[s] ?? 0) + 1}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <Modal onClose={cancel} wide>
      <div className="mb-3 font-pixel text-[10px] text-gold">{title}</div>
      <div className="flex flex-col gap-2">{body}</div>
      <button className="px-btn btn-dark mt-4 w-full" onClick={cancel}>ABBRECHEN</button>
    </Modal>
  );
}

// ================================================================= info modals

export function BagModal({ run, meta, onClose, dispatch }: { run: Run; meta: Meta; onClose: () => void; dispatch: D }) {
  return (
    <Modal onClose={onClose} wide>
      <div className="grid grid-cols-[1fr_1fr] gap-4">
        <Loadout run={run} dispatch={dispatch} />
        <div className="flex flex-col gap-2">
          <span className="font-pixel text-[9px] text-gold">RINGE ({run.rings.length}/{run.ringSlots}) — LINKS NACH RECHTS</span>
          {run.rings.map((r, i) => (
            <div key={r.uid} className="flex items-start gap-2 text-[10px]">
              <span className="font-pixel text-[8px] text-white/40">{i + 1}</span>
              <RingIcon ring={r.key} size={18} />
              <span><b style={{ color: RARITY_COLOR[RINGS[r.key].rarity] }}>{RINGS[r.key].name}</b> — {RINGS[r.key].desc}{RINGS[r.key].growing ? ` (aktuell ×${Math.round((1 + r.grow) * 100) / 100})` : ''}</span>
            </div>
          ))}
          <span className="mt-2 font-pixel text-[9px] text-gold">RELIKTE ({run.relics.length})</span>
          {run.relics.map((id) => (
            <div key={id} className="flex items-start gap-2 text-[10px]">
              <RelicIcon id={id} size={18} />
              <span><b style={{ color: RARITY_COLOR[RELICS[id].rarity] }}>{RELICS[id].name}</b> — {RELICS[id].desc}</span>
            </div>
          ))}
          {run.permMult > 1 && <span className="font-pixel text-[8px] text-violet">DAUERHAFT {fmtMult(run.permMult)} MULTI</span>}
          <BuildInfo run={run} meta={meta} />
          {run.blights.length > 0 && (
            <>
              <span className="mt-2 font-pixel text-[9px] text-blood">FLÜCHE</span>
              {[...new Set(run.blights)].map((b) => (
                <span key={b} className="text-[10px] text-white/70"><b className="text-blood">{BLIGHTS[b].name} ×{run.blights.filter((x) => x === b).length}</b> — {BLIGHTS[b].desc}</span>
              ))}
            </>
          )}
        </div>
      </div>
      <button className="px-btn btn-dark mt-4 w-full" onClick={onClose}>SCHLIESSEN</button>
    </Modal>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} wide>
      <Title className="mb-3 text-[12px]">ANLEITUNG</Title>
      <div className="grid grid-cols-2 gap-4 text-[11px] leading-snug text-white/80">
        <div className="space-y-2">
          <p><b className="text-gold">ZUG:</b> Würfel rollen, Walzen drehen. Würfel direkt nutzen oder antippen und dann eine Walze, um das Symbol zu ERZWINGEN. Walzen halten / stupsen / nachdrehen, dann mit LOS! die Gewinnlinie auslösen.</p>
          <p><b className="text-gold">KETTEN:</b> gleiche Nachbarsymbole kombinieren: 2 = ×1.25, 3 = ×1.75 + KRIT (Bonusdreh), 4 = ×2.25, 5 = ×3. Joker verbinden Ketten.</p>
          <p><b className="text-gold">DOLCHHAGEL:</b> Dolche bauen SCHÄRFE auf; 2+ Dolche feuern n + Schärfe/2 Treffer, halb durchdringend. KRAFT gibt festen Schaden pro Treffer, BLUTUNG noch mehr.</p>
          <p><b className="text-gold">+ vs ×:</b> feste Werte addieren sich zuerst, dann greift ×MULTI: ×MULTI-Würfel, JUWEL-Ketten, GLÜCKS-7-Jackpots und Relikte multiplizieren sich. Danach feuern die RINGE von links nach rechts.</p>
        </div>
        <div className="space-y-2">
          <p><b className="text-gold">ABSICHTEN:</b> die Blase über dem Gegner zeigt seinen nächsten Zug: Angriff, Block, Schwäche, Blockade (Nieten), Gift, Aufladen (×2), Heilung, Diebstahl (Gold). FROST am Gegner senkt seinen Schaden um 10% je Stapel.</p>
          <p><b className="text-gold">SKILL & ULT:</b> jeder Held hat einen Skill (Abklingzeit in Zügen) und eine Ultimative. Die Ult lädt sich durch Kritische Ausbrüche, Kills und genutzte Würfel auf 100% und ist 1× pro Zug einsetzbar.</p>
          <p><b className="text-gold">STUFEN & TALENTE:</b> Kämpfe geben EP (cyan Leiste). Bei Aufstieg wählst du 1 von 3 Talenten. Relikte und Ringe mit gleichem Tag geben Set-Boni ab 3/5/7 Teilen; manche Kombinationen entwickeln sich (siehe TASCHE).</p>
          <p><b className="text-gold">LIZENZ:</b> im Hauptmenü dauerhafte Knoten für Splitter freischalten. Helden steigen zusätzlich in der Meisterschaft auf.</p>
          <p><b className="text-gold">KARTE:</b> nach jedem Kampf Schwarzmarkt oder Rast/Schmiede wählen, dann normaler Kampf oder riskante ELITE (mythischer Booster).</p>
          <p><b className="text-gold">ENDLOS:</b> Akt-3-Boss besiegen, dann auszahlen oder endlos weiter. Jede Schleife: LP ×2.2, Schaden ×1.35, +1 Fluch.</p>
          <p><b className="text-gold">PRESTIGE:</b> Splitter schalten Helden, Silber/Gold-Booster-Pools, Aufstiege und Vitalität frei. Alles speichert automatisch.</p>
        </div>
      </div>
      <button className="px-btn mt-4 w-full" onClick={onClose}>VERSTANDEN</button>
    </Modal>
  );
}
