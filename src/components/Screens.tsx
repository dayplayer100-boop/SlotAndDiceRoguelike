import { useEffect, useState, type ReactNode } from 'react';
import { Sprite } from '../art/Sprite';
import {
  ARCHETYPES, ARCHETYPE_ORDER, BLIGHTS, FACE_INFO, META_UPGRADES, PACK_TIERS, RARITY, RARITY_COLOR, RELICS, SYMBOLS,
} from '../game/data';
import { computeScore, endlessScaling, fusableSymbols, isBossFloor, loopOf, shardsFor, stageName, type Action } from '../game/engine';
import { fmt, fmtMult } from '../game/format';
import type { GameState, PackOption, Run, ShopItem } from '../game/types';
import { FaceTile, faceText, Modal, RelicIcon, Title } from './common';
import { RingIcon, RingRail } from './Rings';
import { RINGS } from '../game/rings';
import { sfx } from '../game/sfx';

type D = (a: Action) => void;

function Center({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center gap-8 overflow-y-auto px-6 py-3">{children}</div>;
}

// ================================================================= menu

export function MenuView({ state, dispatch, onHelp, onContinue }: { state: GameState; dispatch: D; onHelp: () => void; onContinue: () => void }) {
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
            <p className="mt-1 text-[10px] text-white/60">dice • slots • daggers • endless</p>
          </div>
        </div>
        {hasRun && run && (
          <button className="px-btn btn-green glow text-left" onClick={onContinue}>
            ▶ CONTINUE — {ARCHETYPES[run.archetype].name.toUpperCase()} · FLOOR {run.floor} · {stageName(run.floor).toUpperCase()}
          </button>
        )}
        <div className="px-panel flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between">
            <span className="font-pixel text-[9px]">ASCENSION</span>
            <div className="flex items-center gap-2">
              <button className="px-btn btn-dark px-3 py-1.5" disabled={asc <= 0} onClick={() => setAsc(asc - 1)}>−</button>
              <span className="w-8 text-center font-pixel text-[14px] text-blood">{asc}</span>
              <button className="px-btn btn-dark px-3 py-1.5" disabled={asc >= m.maxAscension} onClick={() => setAsc(asc + 1)}>+</button>
            </div>
          </div>
          <p className="text-[10px] leading-tight text-white/55">
            Enemies +{asc * 12}% HP, +{Math.floor(asc / 2)} dmg{asc >= 3 ? ', pricier shop' : ''}{asc >= 4 ? ', blank on every reel' : ''}{asc >= 5 ? ', −6 max HP' : ''}. Shards +{asc * 15}%.
          </p>
          <button className="px-btn text-[12px]" onClick={start}>{confirm ? 'ABANDON RUN & START?' : '▶ NEW RUN'}</button>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center text-[9px] text-white/55">
          {[['RUNS', m.runs], ['BEST FLOOR', m.bestFloor], ['BEST CHAIN', m.bestCombo], ['PRESTIGE', m.prestiges]].map(([k, v]) => (
            <div key={k as string} className="bg-ink py-1.5"><div className="font-pixel text-[11px] text-white">{v}</div>{k}</div>
          ))}
        </div>
        <button className="px-btn btn-dark" onClick={onHelp}>? HOW TO PLAY</button>
      </div>

      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
        <div className="flex items-center justify-between">
          <span className="font-pixel text-[9px]">CHOOSE YOUR HERO</span>
          <span className="flex items-center gap-1 font-pixel text-[10px] text-cyan"><Sprite name="shard" size={14} /> {m.shards}</span>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {ARCHETYPE_ORDER.map((id) => {
            const a = ARCHETYPES[id];
            const unlocked = m.unlockedArchetypes.includes(id);
            const sel = arch === id && unlocked;
            return (
              <button
                key={id}
                onClick={() => (unlocked ? setArch(id) : m.shards >= a.cost && dispatch({ type: 'buyMeta', what: 'archetype', id }))}
                className="flex flex-col items-center gap-1 bg-plum2 p-2 text-center"
                style={{ boxShadow: `0 0 0 3px ${sel ? '#fee761' : '#140c1c'}` }}
              >
                <span className={unlocked ? '' : 'opacity-30 grayscale'}><Sprite name={a.sprite} size={44} /></span>
                <span className="font-pixel text-[7px] text-white">{a.name.toUpperCase()}</span>
                <span className="text-[9px] leading-tight text-white/55">{a.desc}</span>
                {!unlocked && (
                  <span className={`flex items-center gap-1 font-pixel text-[7px] ${m.shards >= a.cost ? 'text-cyan' : 'text-white/40'}`}>
                    <Sprite name="shard" size={10} /> {a.cost} UNLOCK
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="px-panel flex flex-col gap-2.5 p-3">
          <span className="font-pixel text-[9px] text-cyan">PRESTIGE UPGRADES</span>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-pixel text-[8px]">BOOSTER POOL: {PACK_TIERS[m.packTier].name.toUpperCase()}</div>
              <div className="text-[9px] text-white/55">Silver: Epic relics, Gems/7s/Skulls, ×MULT faces. Gold: Mythic relics, top faces.</div>
            </div>
            <button className="px-btn btn-violet shrink-0" disabled={!nextTier || m.shards < nextTier.cost} onClick={() => dispatch({ type: 'buyMeta', what: 'tier' })}>
              {nextTier ? `${nextTier.name.toUpperCase()} ${nextTier.cost}` : 'MAX'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-pixel text-[8px]">VITALITY {m.vitality}/{META_UPGRADES.vitalityMax}</div>
              <div className="text-[9px] text-white/55">+5 max HP for every hero.</div>
            </div>
            <button className="px-btn btn-violet shrink-0" disabled={m.vitality >= META_UPGRADES.vitalityMax || m.shards < vitCost} onClick={() => dispatch({ type: 'buyMeta', what: 'vitality' })}>
              {m.vitality >= META_UPGRADES.vitalityMax ? 'MAX' : `+5 HP ${vitCost}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ================================================================= reward / crossroads / path / boss

export function RewardView({ run, dispatch }: { run: Run; dispatch: D }) {
  const r = run.reward!;
  const packName = r.freePack === 'mythic' ? 'MYTHIC' : r.freePack?.toUpperCase();
  return (
    <Center>
      <Sprite name="coin" size={96} className="bob" />
      <div className="flex w-72 flex-col gap-3">
        <Title className="text-[18px]">VICTORY!</Title>
        <div className="px-panel flex flex-col gap-2 p-3 font-pixel text-[10px]">
          <span className="flex items-center gap-2 text-gold"><Sprite name="coin" size={16} /> +{fmt(r.gold)} GOLD</span>
          {r.freePack && <span className={`flex items-center gap-2 ${r.freePack === 'mythic' ? 'text-gold2 blink' : 'text-violet'}`}><Sprite name="pack" size={16} /> FREE {packName} BOOSTER</span>}
        </div>
        <button className="px-btn glow text-[12px]" onClick={() => dispatch({ type: 'collectReward' })}>COLLECT</button>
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
      <Title className="text-[14px]">CROSSROADS — FLOOR {run.floor} CLEARED</Title>
      <div className="flex gap-6">
        <NodeCard sprite="shop" title="BLACK MARKET" desc="Booster packs, die upgrades, reel thinning, healing." accent="#feae34" onClick={() => dispatch({ type: 'visit', node: 'shop' })} />
        <NodeCard sprite="anvil" title="REST / FORGE" desc="Heal 35%, OR fuse two dice, OR fuse 2 symbols into a +50% level." accent="#f77622" onClick={() => dispatch({ type: 'visit', node: 'forge' })} />
        <NodeCard sprite="arrows" title="PRESS ON" desc="Skip straight to the next encounter." accent="#8b8b9b" onClick={() => dispatch({ type: 'skipNode' })} />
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
      <Title className="text-[14px]">FLOOR {next} · {stageName(next).toUpperCase()}</Title>
      {loop > 0 && (
        <span className="text-[10px] text-blood">Endless scaling: HP {fmtMult(endlessScaling(loop).hp)} · DMG {fmtMult(endlessScaling(loop).dmg)}{(next - 1) % 5 === 0 ? ' · a new BLIGHT awaits' : ''}</span>
      )}
      <div className="flex gap-6">
        {boss ? (
          <NodeCard sprite="devil" title="BOSS" desc="The act boss blocks the way. Relic booster on victory." accent="#e43b44" onClick={() => dispatch({ type: 'nextFight', elite: false })} />
        ) : (
          <>
            <NodeCard sprite="skullEnemy" title="BATTLE" desc="A regular fight. Free dice or reel booster." accent="#63c74d" onClick={() => dispatch({ type: 'nextFight', elite: false })} />
            <NodeCard sprite="dragon" title="ELITE (RISK)" desc="Much harder fight — guaranteed MYTHIC booster pack." accent="#c050ff" onClick={() => dispatch({ type: 'nextFight', elite: true })} />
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
        <Title className="text-[16px]">{final ? (run.endless ? `LOOP ${loopOf(run.floor)} CONQUERED!` : 'THE HOUSE FALLS!') : 'BOSS DEFEATED!'}</Title>
        <p className="text-[11px] text-white/70">
          {final
            ? 'Cash out now for a ×2 shard payout, or push into ENDLESS: enemy HP ×1.9, damage ×1.3 and a new Blight every loop — forever.'
            : 'Prestige now to bank your run, or push deeper for a bigger payout (if you survive).'}
        </p>
        <div className="px-panel flex items-center gap-2 p-3 font-pixel text-[10px] text-cyan">
          <Sprite name="shard" size={16} /> {final ? 'CASH OUT' : 'PRESTIGE'}: {shards} SHARDS
        </div>
        <div className="flex gap-3">
          <button className="px-btn btn-violet flex-1" onClick={() => dispatch({ type: 'prestige' })}>{final ? 'CASH OUT & PRESTIGE' : 'PRESTIGE'}</button>
          <button className="px-btn btn-red flex-1" onClick={() => dispatch({ type: 'continueRun' })}>{final ? (run.endless ? 'NEXT LOOP ▶' : 'ENTER ENDLESS ▶') : 'CONTINUE ▶'}</button>
        </div>
      </div>
    </Center>
  );
}

export function SummaryView({ run, dispatch }: { run: Run; dispatch: D }) {
  const s = run.summary!;
  const dead = s.result === 'death';
  const rows: [string, string | number][] = [
    ['Hero', ARCHETYPES[s.archetype].name],
    ['Ascension', s.ascension],
    ['Floor reached', `${s.floor} (${stageName(s.floor)})`],
    ['Highest combo chain', s.stats.highestCombo],
    ['Highest fire damage', fmt(s.stats.highestHit)],
    ['Highest MULT', fmtMult(s.stats.highestMult)],
    ['Critical bursts', s.stats.crits],
    ['Damage dealt', fmt(s.stats.damageDealt)],
    ['Enemies / bosses', `${s.stats.enemiesKilled} / ${s.stats.bossesKilled}`],
    ['Gold earned', fmt(s.stats.goldEarned)],
    ['Turns', s.stats.turns],
    ['Score', fmt(s.score)],
  ];
  return (
    <div className="grid h-full grid-cols-[1fr_1.3fr] gap-5 px-6 py-4">
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <Sprite name={dead ? 'skull' : 'crown'} size={88} className="bob" />
        <Title className={`text-[20px] ${dead ? '!text-blood' : ''}`}>{dead ? 'GAME OVER' : s.result === 'victory' ? 'CASHED OUT!' : 'PRESTIGE!'}</Title>
        {s.killedBy && <p className="text-[11px] text-white/60">Slain by {s.killedBy}</p>}
        <div className="px-panel flex flex-col items-center gap-1 px-6 py-3">
          <span className="flex items-center gap-2 font-pixel text-[16px] text-cyan"><Sprite name="shard" size={20} /> +{s.shards}</span>
          <span className="text-[10px] text-white/55">Prestige shards banked</span>
          {s.ascensionUnlocked !== null && <span className="font-pixel text-[8px] text-blood">ASCENSION {s.ascensionUnlocked} UNLOCKED!</span>}
        </div>
        <button className="px-btn w-56 text-[12px]" onClick={() => dispatch({ type: 'toMenu' })}>BACK TO MENU</button>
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
  dicePack: { sprite: 'die', name: 'DICE BOOSTER', desc: 'Draft 1 of 3 dice faces' },
  reelPack: { sprite: 'reel', name: 'REEL BOOSTER', desc: 'Draft 1 of 3 reel symbols' },
  relicPack: { sprite: 'pack', name: 'RELIC BOOSTER', desc: 'Draft 1 of 3 relics' },
  upgradeDie: { sprite: 'xmult', name: 'UPGRADE DIE', desc: 'All faces +1 (×MULT +10%), blanks → ATK 3' },
  removeSymbol: { sprite: 'blank', name: 'THIN REEL', desc: 'Remove one symbol from a reel' },
  heal: { sprite: 'heart', name: 'POTION', desc: 'Heal 30% max HP' },
  newDie: { sprite: 'die', name: 'EXTRA DIE', desc: 'Add a basic die (max 4)' },
  ringPack: { sprite: 'ring', name: 'RING BOOSTER', desc: 'Draft 1 of 3 rings' },
  ringSlot: { sprite: 'emptySlot', name: 'RING SLOT', desc: '+1 ring slot (max 6)' },
  pedestal1: { sprite: 'ring', name: 'RING', desc: '' },
  pedestal2: { sprite: 'ring', name: 'RING', desc: '' },
};

export function ShopView({ run, dispatch }: { run: Run; dispatch: D }) {
  return (
    <div className="grid h-full grid-cols-[1.5fr_1fr] gap-5 px-5 py-3">
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <Sprite name="shop" size={36} />
          <Title className="text-[14px]">BLACK MARKET</Title>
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
                <span className={`font-pixel text-[8px] ${afford ? 'text-gold' : 'text-blood'}`}>{it.sold ? 'SOLD' : `${fmt(it.price)}G`}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-stretch gap-3">
          <span className="flex items-center font-pixel text-[7px] leading-tight text-gold">RING<br />PEDESTAL</span>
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
                <span className={`font-pixel text-[8px] ${afford ? 'text-gold' : 'text-blood'}`}>{it.sold ? 'SOLD' : `${fmt(it.price)}G`}</span>
              </button>
            );
          })}
        </div>
        <button className="px-btn btn-red mt-auto text-[11px]" onClick={() => dispatch({ type: 'leaveShop' })}>LEAVE ▶</button>
      </div>
      <Loadout run={run} dispatch={dispatch} />
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

export function ForgeView({ run, dispatch }: { run: Run; dispatch: D }) {
  const fusable = fusableSymbols(run);
  return (
    <div className="grid h-full grid-cols-[1.5fr_1fr] gap-5 px-5 py-3">
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <Sprite name="anvil" size={36} />
          <Title className="text-[14px]">REST & FORGE</Title>
          <span className="text-[10px] text-white/55">{run.forgeUsed ? 'The fire burns low…' : 'Choose ONE.'}</span>
        </div>
        <div className="flex gap-4">
          <NodeCard sprite="heart" title="REST" desc={`Heal 35% (${Math.ceil(run.maxHp * 0.35)} HP).`} accent="#ff6b97" disabled={run.forgeUsed} onClick={() => dispatch({ type: 'forgeRest' })} />
          <NodeCard sprite="die" title="FUSE DICE" desc="Merge two dice: best face per side, +1 each. Frees nothing, compresses power." accent="#2ce8f5" disabled={run.forgeUsed || run.dice.length < 2} onClick={() => dispatch({ type: 'forgeFuseDice' })} />
          <NodeCard sprite="gem" title="FUSE SYMBOLS" desc="Melt 2 copies of a symbol → that symbol +50% power for the run (reel thinning!)." accent="#63c74d" disabled={run.forgeUsed || fusable.length === 0} onClick={() => dispatch({ type: 'forgeFuseSymbol' })} />
        </div>
        <button className="px-btn btn-red mt-auto text-[11px]" onClick={() => dispatch({ type: 'leaveForge' })}>LEAVE ▶</button>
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
          <span className="font-pixel text-[8px] text-white/60">RING RAIL — TAP TO REORDER / SELL</span>
          <div className="pt-3"><RingRail run={run} dispatch={dispatch} fx={[]} compact /></div>
        </>
      )}
      <span className="font-pixel text-[8px] text-white/60">DICE</span>
      {run.dice.map((d) => (
        <div key={d.id} className="flex gap-1">
          {d.faces.map((fc, i) => (
            <span key={i} className="bg-[#efe9f6]" style={{ boxShadow: '0 0 0 2px #140c1c' }}><FaceTile face={fc} size={30} /></span>
          ))}
          {d.level > 0 && <span className="self-center font-pixel text-[7px] text-gold">+{d.level}</span>}
        </div>
      ))}
      <span className="mt-1 font-pixel text-[8px] text-white/60">REELS</span>
      {run.reels.map((r) => (
        <div key={r.id} className="flex flex-wrap gap-0.5 bg-ink p-1">
          {r.strip.map((s, i) => <Sprite key={i} name={s} size={18} />)}
        </div>
      ))}
      {levels.length > 0 && (
        <div className="flex flex-wrap gap-2 text-[9px]">
          {levels.map(([s, v]) => <span key={s} className="flex items-center gap-1 text-mint"><Sprite name={s} size={14} /> LV{v}</span>)}
        </div>
      )}
      {run.relics.length > 0 && (
        <>
          <span className="mt-1 font-pixel text-[8px] text-white/60">RELICS</span>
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
    return { sprite: 'ring', ring: o.ring, title: g.name.toUpperCase(), desc: g.desc, color: RARITY_COLOR[g.rarity], rarity: `${RARITY[g.rarity]} RING` };
  }
  const r = RELICS[o.relic];
  return { sprite: r.sprite, title: r.name.toUpperCase(), desc: r.desc, color: RARITY_COLOR[r.rarity], rarity: RARITY[r.rarity] };
}

export function PackView({ run, dispatch }: { run: Run; dispatch: D }) {
  const pack = run.pack!;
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
  const label = pack.kind === 'mythic' ? 'MYTHIC' : pack.kind.toUpperCase();
  return (
    <div className="relative flex h-full flex-col items-center justify-center gap-4 px-6">
      {stage !== 'open' ? (
        <>
          <Title className="text-[13px]">{label} BOOSTER — TAP TO TEAR</Title>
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
              <span className="absolute inset-0 flex items-center justify-center font-pixel text-[7px] text-ink">✂ TEAR ✂</span>
            </div>
            {stage === 'tearing' && sparks.map((p) => (
              <span key={p.id} className="particle left-1/2 top-6" style={{ background: p.c, ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px` }} />
            ))}
          </button>
          <button className="px-btn btn-dark" onClick={() => dispatch({ type: 'skipPack' })}>SKIP</button>
        </>
      ) : (
        <>
          <Title className="text-[13px]">DRAFT ONE CARD</Title>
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
          <button className="px-btn btn-dark" onClick={() => dispatch({ type: 'skipPack' })}>SKIP</button>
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
    title = p.kind === 'upgradeDie' ? 'UPGRADE WHICH DIE?' : `ADD ${faceText(p.face)} TO WHICH DIE?`;
    body = dieRow();
  } else if (p.kind === 'fuseDice') {
    title = p.first ? 'FUSE WITH WHICH DIE? (IT WILL BE CONSUMED)' : 'FUSE: PICK THE DIE TO KEEP';
    body = dieRow((id) => id !== p.first);
  } else if (p.kind === 'faceTarget') {
    const die = run.dice.find((d) => d.id === p.dieId)!;
    title = `REPLACE WHICH FACE WITH ${faceText(p.face)}?`;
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
    title = p.kind === 'symbolTarget' ? `ADD ${p.count}× ${SYMBOLS[p.sym].name.toUpperCase()} TO WHICH REEL?` : 'REMOVE A SYMBOL FROM WHICH REEL?';
    body = run.reels.map((r, ri) => (
      <button key={r.id} className="flex flex-wrap items-center gap-0.5 bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'chooseReel', reelId: r.id })}>
        <span className="mr-2 font-pixel text-[8px] text-white/50">#{ri + 1}</span>
        {r.strip.map((s, i) => <Sprite key={i} name={s} size={22} />)}
      </button>
    ));
  } else if (p.kind === 'removeSymbol') {
    const reel = run.reels.find((r) => r.id === p.reelId)!;
    title = 'TAP THE SYMBOL TO REMOVE';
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
    title = `RING RAIL FULL — REPLACE WHICH RING WITH ${RINGS[p.ring].name.toUpperCase()}? (OLD ONE IS SOLD)`;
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
    title = 'MELT 2 COPIES OF WHICH SYMBOL? (+50% POWER)';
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
      <button className="px-btn btn-dark mt-4 w-full" onClick={cancel}>CANCEL</button>
    </Modal>
  );
}

// ================================================================= info modals

export function BagModal({ run, onClose, dispatch }: { run: Run; onClose: () => void; dispatch: D }) {
  return (
    <Modal onClose={onClose} wide>
      <div className="grid grid-cols-[1fr_1fr] gap-4">
        <Loadout run={run} dispatch={dispatch} />
        <div className="flex flex-col gap-2">
          <span className="font-pixel text-[9px] text-gold">RINGS ({run.rings.length}/{run.ringSlots}) — LEFT TO RIGHT</span>
          {run.rings.map((r, i) => (
            <div key={r.uid} className="flex items-start gap-2 text-[10px]">
              <span className="font-pixel text-[8px] text-white/40">{i + 1}</span>
              <RingIcon ring={r.key} size={18} />
              <span><b style={{ color: RARITY_COLOR[RINGS[r.key].rarity] }}>{RINGS[r.key].name}</b> — {RINGS[r.key].desc}{RINGS[r.key].growing ? ` (now ×${Math.round((1 + r.grow) * 100) / 100})` : ''}</span>
            </div>
          ))}
          <span className="mt-2 font-pixel text-[9px] text-gold">RELICS ({run.relics.length})</span>
          {run.relics.map((id) => (
            <div key={id} className="flex items-start gap-2 text-[10px]">
              <RelicIcon id={id} size={18} />
              <span><b style={{ color: RARITY_COLOR[RELICS[id].rarity] }}>{RELICS[id].name}</b> — {RELICS[id].desc}</span>
            </div>
          ))}
          {run.permMult > 1 && <span className="font-pixel text-[8px] text-violet">PERMANENT {fmtMult(run.permMult)} MULT</span>}
          {run.blights.length > 0 && (
            <>
              <span className="mt-2 font-pixel text-[9px] text-blood">BLIGHTS</span>
              {[...new Set(run.blights)].map((b) => (
                <span key={b} className="text-[10px] text-white/70"><b className="text-blood">{BLIGHTS[b].name} ×{run.blights.filter((x) => x === b).length}</b> — {BLIGHTS[b].desc}</span>
              ))}
            </>
          )}
        </div>
      </div>
      <button className="px-btn btn-dark mt-4 w-full" onClick={onClose}>CLOSE</button>
    </Modal>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} wide>
      <Title className="mb-3 text-[12px]">HOW TO PLAY</Title>
      <div className="grid grid-cols-2 gap-4 text-[11px] leading-snug text-white/80">
        <div className="space-y-2">
          <p><b className="text-gold">TURN:</b> dice roll, reels spin. Use a die directly, or tap it and then a reel to FORCE that symbol. Lock / nudge / respin reels, then FIRE the payline.</p>
          <p><b className="text-gold">CHAINS:</b> adjacent equal symbols combo: 2 = ×1.25, 3 = ×1.75 + CRIT (bonus spin), 4 = ×2.25, 5 = ×3. Wilds join chains.</p>
          <p><b className="text-gold">DAGGER BARRAGE:</b> daggers build EDGE; 2+ daggers fire n + Edge/2 hits, half piercing. POWER adds flat damage per hit, BLEED adds more.</p>
          <p><b className="text-gold">+ vs ×:</b> flat values add up first, then ×MULT applies: ×MULT dice, GEM chains, LUCKY-7 jackpots and relics multiply each other.</p>
        </div>
        <div className="space-y-2">
          <p><b className="text-gold">INTENTS:</b> the bubble over the enemy shows its next move: attack, block, weak, jam (blank symbols), poison, charge (×2), heal.</p>
          <p><b className="text-gold">MAP:</b> after each fight pick Black Market or Rest/Forge, then a normal battle or a risky ELITE (mythic booster).</p>
          <p><b className="text-gold">ENDLESS:</b> beat the Act 3 boss, then cash out or go endless. Every loop: HP ×1.9, dmg ×1.3, +1 Blight.</p>
          <p><b className="text-gold">PRESTIGE:</b> shards unlock heroes, Silver/Gold booster pools, Ascensions and vitality. Everything auto-saves.</p>
        </div>
      </div>
      <button className="px-btn mt-4 w-full" onClick={onClose}>GOT IT</button>
    </Modal>
  );
}
