import { useState } from 'react';
import { ARCHETYPES, ARCHETYPE_ORDER, FACE_INFO, META_UPGRADES, PACK_TIERS, RELICS, SYMBOLS } from '../game/data';
import { computeScore, shardsFor, type Action } from '../game/engine';
import type { GameState, PackOption, Run, ShopItem } from '../game/types';
import { FaceChip, faceText, Modal } from './common';

type D = (a: Action) => void;

// ------------------------------------------------------------------ menu

export function MenuView({ state, dispatch, onHelp, onContinue }: { state: GameState; dispatch: D; onHelp: () => void; onContinue: () => void }) {
  const m = state.meta;
  const [arch, setArch] = useState(m.unlockedArchetypes[m.unlockedArchetypes.length - 1]);
  const [asc, setAsc] = useState(m.maxAscension);
  const [confirm, setConfirm] = useState(false);
  const run = state.run;
  const hasRun = !!run && !['gameover', 'victory'].includes(run.screen);
  const nextTier = PACK_TIERS[m.packTier + 1];
  const vitCost = META_UPGRADES.vitalityCost(m.vitality);

  const start = () => {
    if (hasRun && !confirm) return setConfirm(true);
    if (hasRun) dispatch({ type: 'abandonRun' });
    dispatch({ type: 'toMenu' });
    dispatch({ type: 'startRun', archetype: arch, ascension: asc });
    setConfirm(false);
    onContinue();
  };

  return (
    <div className="flex flex-col gap-3 overflow-y-auto px-4 pb-6">
      <div className="pt-4 text-center">
        <div className="bob text-6xl">🎰🗡️🎲</div>
        <h1 className="mt-2 bg-gradient-to-b from-amber-200 to-amber-500 bg-clip-text text-4xl font-black tracking-tight text-transparent">REEL ROGUE</h1>
        <p className="text-xs text-zinc-400">Dice • Slots • Daggers — a roguelike gamble</p>
      </div>

      {hasRun && run && (
        <button className="btn-gold glow text-lg" onClick={onContinue}>
          ▶ Continue run — {ARCHETYPES[run.archetype].icon} floor {run.floor}
        </button>
      )}

      <div className="panel p-3">
        <div className="mb-2 flex items-center justify-between text-sm font-bold text-zinc-200">
          <span>Choose your hero</span>
          <span className="text-amber-300">💎 {m.shards} shards</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ARCHETYPE_ORDER.map((id) => {
            const a = ARCHETYPES[id];
            const unlocked = m.unlockedArchetypes.includes(id);
            return (
              <button
                key={id}
                onClick={() => (unlocked ? setArch(id) : m.shards >= a.cost && dispatch({ type: 'buyMeta', what: 'archetype', id }))}
                className={`rounded-xl p-2 text-left ring-2 transition ${
                  arch === id && unlocked ? 'bg-amber-400/15 ring-amber-400' : 'bg-black/30 ring-white/5'
                } ${!unlocked ? 'opacity-80' : ''}`}
              >
                <div className="text-2xl">{unlocked ? a.icon : '🔒'}</div>
                <div className="font-black text-white">{a.name}</div>
                <div className="text-[10px] leading-tight text-zinc-400">{a.desc}</div>
                {!unlocked && (
                  <div className={`mt-1 text-xs font-bold ${m.shards >= a.cost ? 'text-amber-300' : 'text-zinc-500'}`}>
                    Unlock: 💎 {a.cost}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-bold text-zinc-200">Ascension</span>
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-3 py-1" disabled={asc <= 0} onClick={() => setAsc(asc - 1)}>−</button>
            <span className="w-8 text-center text-lg font-black text-rose-300">{asc}</span>
            <button className="btn-ghost px-3 py-1" disabled={asc >= m.maxAscension} onClick={() => setAsc(asc + 1)}>+</button>
          </div>
        </div>
        <p className="mt-1 text-[10px] text-zinc-500">
          Enemies +{Math.round(asc * 12)}% HP, +{Math.floor(asc / 2)} dmg{asc >= 3 ? ', pricier shop' : ''}{asc >= 4 ? ', blank on every reel' : ''}{asc >= 5 ? ', −6 max HP' : ''}. Shards +{asc * 15}%.
        </p>
        <button className="btn-gold mt-3 w-full text-lg" onClick={start}>
          {confirm ? 'Abandon current run & start new?' : hasRun ? 'New Run' : '▶ New Run'}
        </button>
      </div>

      <div className="panel p-3">
        <div className="mb-2 text-sm font-bold text-zinc-200">💎 Prestige Upgrades</div>
        <div className="flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-white">Booster Pool: {PACK_TIERS[m.packTier].name}</div>
              <div className="text-[10px] text-zinc-400">Stronger faces, Multiplier symbols and rare relics in packs.</div>
            </div>
            <button className="btn-ghost px-3 py-2 text-xs" disabled={!nextTier || m.shards < nextTier.cost} onClick={() => dispatch({ type: 'buyMeta', what: 'tier' })}>
              {nextTier ? `${nextTier.name} 💎${nextTier.cost}` : 'MAX'}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-bold text-white">Vitality {m.vitality}/{META_UPGRADES.vitalityMax}</div>
              <div className="text-[10px] text-zinc-400">+5 max HP for every hero.</div>
            </div>
            <button className="btn-ghost px-3 py-2 text-xs" disabled={m.vitality >= META_UPGRADES.vitalityMax || m.shards < vitCost} onClick={() => dispatch({ type: 'buyMeta', what: 'vitality' })}>
              {m.vitality >= META_UPGRADES.vitalityMax ? 'MAX' : `+5 HP 💎${vitCost}`}
            </button>
          </div>
        </div>
      </div>

      <div className="panel grid grid-cols-4 gap-1 p-3 text-center text-[10px] text-zinc-400">
        <div><div className="text-base font-black text-white">{m.runs}</div>Runs</div>
        <div><div className="text-base font-black text-white">{m.bestFloor}</div>Best floor</div>
        <div><div className="text-base font-black text-white">{m.bestCombo}</div>Best chain</div>
        <div><div className="text-base font-black text-white">{m.prestiges}</div>Prestiges</div>
      </div>
      <button className="btn-ghost" onClick={onHelp}>❓ How to play</button>
    </div>
  );
}

// ------------------------------------------------------------------ reward / boss

export function RewardView({ run, dispatch }: { run: Run; dispatch: D }) {
  const r = run.reward!;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="bob text-7xl">💰</div>
      <h2 className="text-3xl font-black text-amber-300">Victory!</h2>
      <div className="panel w-full p-4 text-lg text-white">
        <div>🪙 +{r.gold} gold</div>
        {r.freePack && <div className="mt-1">🎁 Free {r.freePack} booster pack</div>}
      </div>
      <button className="btn-gold glow w-full text-lg" onClick={() => dispatch({ type: 'collectReward' })}>Collect</button>
    </div>
  );
}

export function BossClearedView({ run, dispatch }: { run: Run; dispatch: D }) {
  const score = computeScore(run);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="bob text-7xl">👑</div>
      <h2 className="text-3xl font-black text-amber-300">Boss defeated!</h2>
      <p className="text-sm text-zinc-300">Prestige now to bank your run, or push deeper for a bigger payout (if you survive).</p>
      <div className="panel w-full p-4 text-white">
        <div>Prestige now: 💎 {shardsFor(score, run.ascension, 'prestige')} shards</div>
        <div className="text-xs text-zinc-400">Unlocks the next Ascension when played at your highest level.</div>
      </div>
      <button className="btn-gold w-full text-lg" onClick={() => dispatch({ type: 'prestige' })}>✨ Prestige</button>
      <button className="btn-ghost w-full" onClick={() => dispatch({ type: 'continueRun' })}>Continue to Act {Math.floor(run.floor / 5) + 1} ▶</button>
    </div>
  );
}

export function SummaryView({ run, dispatch }: { run: Run; dispatch: D }) {
  const s = run.summary!;
  const dead = s.result === 'death';
  const rows: [string, string | number][] = [
    ['Hero', `${ARCHETYPES[s.archetype].icon} ${ARCHETYPES[s.archetype].name}`],
    ['Ascension', s.ascension],
    ['Floor reached', `${s.floor} / 15`],
    ['Highest combo chain', s.stats.highestCombo],
    ['Highest single hit', s.stats.highestHit],
    ['Critical bursts', s.stats.crits],
    ['Damage dealt', s.stats.damageDealt],
    ['Enemies slain', s.stats.enemiesKilled],
    ['Bosses slain', s.stats.bossesKilled],
    ['Gold earned', s.stats.goldEarned],
    ['Turns', s.stats.turns],
    ['Score', s.score],
  ];
  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto px-5 py-4">
      <div className="text-center">
        <div className="text-6xl">{dead ? '💀' : s.result === 'victory' ? '🏆' : '✨'}</div>
        <h2 className={`text-3xl font-black ${dead ? 'text-rose-400' : 'text-amber-300'}`}>
          {dead ? 'GAME OVER' : s.result === 'victory' ? 'THE HOUSE FALLS!' : 'PRESTIGE!'}
        </h2>
        {s.killedBy && <p className="text-sm text-zinc-400">Slain by {s.killedBy}</p>}
      </div>
      <div className="panel divide-y divide-white/5 px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between py-1.5 text-sm">
            <span className="text-zinc-400">{k}</span>
            <span className="font-bold text-white">{v}</span>
          </div>
        ))}
      </div>
      <div className="panel p-4 text-center">
        <div className="text-2xl font-black text-amber-300">+{s.shards} 💎</div>
        <div className="text-xs text-zinc-400">Prestige Shards banked</div>
        {s.ascensionUnlocked !== null && <div className="mt-1 font-bold text-rose-300">Ascension {s.ascensionUnlocked} unlocked!</div>}
      </div>
      <button className="btn-gold text-lg" onClick={() => dispatch({ type: 'toMenu' })}>Back to menu</button>
    </div>
  );
}

// ------------------------------------------------------------------ shop & packs

const SHOP_INFO: Record<ShopItem['id'], { icon: string; name: string; desc: string }> = {
  dicePack: { icon: '🎲', name: 'Dice Booster', desc: 'Draft 1 of 3 dice faces' },
  reelPack: { icon: '🎰', name: 'Reel Booster', desc: 'Draft 1 of 3 reel symbols' },
  relicPack: { icon: '🏺', name: 'Relic Booster', desc: 'Draft 1 of 3 relics' },
  upgradeDie: { icon: '⬆️', name: 'Upgrade Die', desc: 'All faces +1, blanks → ⚔️3' },
  removeSymbol: { icon: '✂️', name: 'Remove Symbol', desc: 'Cut a weak symbol from a reel' },
  heal: { icon: '❤️', name: 'Healing Draught', desc: 'Heal 30% max HP' },
  newDie: { icon: '➕', name: 'Extra Die', desc: 'Add a basic die (max 4)' },
};

export function ShopView({ run, dispatch }: { run: Run; dispatch: D }) {
  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto px-4 pb-4">
      <div className="text-center">
        <div className="text-4xl">🏪</div>
        <h2 className="text-2xl font-black text-amber-300">Black Market</h2>
        <p className="text-xs text-zinc-400">Next: floor {run.floor + 1}{(run.floor + 1) % 5 === 0 ? ' — BOSS' : (run.floor + 1) % 5 === 4 ? ' — Elite' : ''}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {run.shop.map((it) => {
          const info = SHOP_INFO[it.id];
          const afford = run.gold >= it.price;
          return (
            <button
              key={it.id}
              disabled={it.sold || !afford || (it.id === 'heal' && run.hp >= run.maxHp)}
              onClick={() => dispatch({ type: 'buy', item: it.id })}
              className="panel flex flex-col items-center gap-1 p-3 text-center transition active:scale-95 disabled:opacity-40"
            >
              <span className="text-3xl">{info.icon}</span>
              <span className="text-sm font-black text-white">{info.name}</span>
              <span className="text-[10px] leading-tight text-zinc-400">{info.desc}</span>
              <span className={`text-sm font-bold ${afford ? 'text-amber-300' : 'text-rose-400'}`}>{it.sold ? 'SOLD' : `🪙 ${it.price}`}</span>
            </button>
          );
        })}
      </div>
      <Loadout run={run} />
      <button className="btn-red mt-auto text-lg" onClick={() => dispatch({ type: 'leaveShop' })}>Next battle ⚔️</button>
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

function Loadout({ run }: { run: Run }) {
  return (
    <div className="panel flex flex-col gap-2 p-3 text-xs">
      <div className="font-bold text-zinc-300">Your dice</div>
      {run.dice.map((d) => (
        <div key={d.id} className="flex gap-1">
          {d.faces.map((fc, i) => (
            <span key={i} className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-zinc-900"><FaceChip face={fc} small /></span>
          ))}
        </div>
      ))}
      <div className="font-bold text-zinc-300">Your reels</div>
      {run.reels.map((r) => (
        <div key={r.id} className="flex flex-wrap gap-0.5 text-base">
          {r.strip.map((s, i) => <span key={i}>{SYMBOLS[s].icon}</span>)}
        </div>
      ))}
    </div>
  );
}

function optionView(o: PackOption) {
  if (o.kind === 'face') return { icon: FACE_INFO[o.face.kind].icon, title: faceText(o.face), desc: 'Replace a face on one of your dice.' };
  if (o.kind === 'symbol') return { icon: SYMBOLS[o.sym].icon.repeat(o.count), title: `${o.count}× ${SYMBOLS[o.sym].name}`, desc: SYMBOLS[o.sym].desc };
  const r = RELICS[o.relic];
  return { icon: r.icon, title: r.name, desc: r.desc, rarity: ['Common', 'Uncommon', 'Rare'][r.rarity] };
}

export function PackView({ run, dispatch }: { run: Run; dispatch: D }) {
  const pack = run.pack!;
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="text-center">
        <div className="text-4xl">🎁</div>
        <h2 className="text-2xl font-black capitalize text-amber-300">{pack.kind} Booster</h2>
        <p className="text-xs text-zinc-400">Draft one card</p>
      </div>
      <div className="flex flex-col gap-3" style={{ perspective: 800 }}>
        {pack.options.map((o, i) => {
          const v = optionView(o);
          return (
            <button
              key={i}
              className="card-in panel flex items-center gap-3 bg-gradient-to-r from-violet-900/60 to-zinc-900 p-4 text-left ring-1 ring-amber-300/30 active:scale-95"
              style={{ animationDelay: `${i * 140}ms` }}
              onClick={() => dispatch({ type: 'pickOption', index: i })}
            >
              <span className="text-4xl">{v.icon}</span>
              <span className="flex-1">
                <span className="block font-black text-white">{v.title}</span>
                <span className="block text-xs text-zinc-400">{v.desc}</span>
                {'rarity' in v && <span className="text-[10px] font-bold uppercase text-amber-300">{v.rarity}</span>}
              </span>
            </button>
          );
        })}
      </div>
      <button className="btn-ghost mt-auto" onClick={() => dispatch({ type: 'skipPack' })}>Skip</button>
      <PendingModal run={run} dispatch={dispatch} />
    </div>
  );
}

function PendingModal({ run, dispatch }: { run: Run; dispatch: D }) {
  const p = run.pending;
  if (!p) return null;
  const cancel = () => dispatch({ type: 'cancelPending' });
  let title = '';
  let body: React.ReactNode = null;
  if ((p.kind === 'faceTarget' && !p.dieId) || p.kind === 'upgradeDie') {
    title = p.kind === 'upgradeDie' ? 'Upgrade which die?' : `Add ${faceText(p.face)} to which die?`;
    body = run.dice.map((d) => (
      <button key={d.id} className="flex gap-1 rounded-xl bg-white/5 p-2 active:scale-95" onClick={() => dispatch({ type: 'chooseDie', dieId: d.id })}>
        {d.faces.map((fc, i) => (
          <span key={i} className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-zinc-900"><FaceChip face={fc} small /></span>
        ))}
      </button>
    ));
  } else if (p.kind === 'faceTarget') {
    const die = run.dice.find((d) => d.id === p.dieId)!;
    title = `Replace which face with ${faceText(p.face)}?`;
    body = (
      <div className="grid grid-cols-3 gap-2">
        {die.faces.map((fc, i) => (
          <button key={i} className="flex h-14 items-center justify-center rounded-xl bg-white text-zinc-900 active:scale-95" onClick={() => dispatch({ type: 'chooseFace', faceIndex: i })}>
            <FaceChip face={fc} />
          </button>
        ))}
      </div>
    );
  } else if (p.kind === 'symbolTarget' || (p.kind === 'removeSymbol' && !p.reelId)) {
    title = p.kind === 'symbolTarget' ? `Add ${p.count}× ${SYMBOLS[p.sym].icon} to which reel?` : 'Remove a symbol from which reel?';
    body = run.reels.map((r, ri) => (
      <button key={r.id} className="flex flex-wrap items-center gap-0.5 rounded-xl bg-white/5 p-2 text-lg active:scale-95" onClick={() => dispatch({ type: 'chooseReel', reelId: r.id })}>
        <span className="mr-1 text-xs text-zinc-400">#{ri + 1}</span>
        {r.strip.map((s, i) => <span key={i}>{SYMBOLS[s].icon}</span>)}
      </button>
    ));
  } else if (p.kind === 'removeSymbol') {
    const reel = run.reels.find((r) => r.id === p.reelId)!;
    title = 'Tap the symbol to remove';
    body = (
      <div className="flex flex-wrap gap-2">
        {reel.strip.map((s, i) => (
          <button key={i} disabled={reel.strip.length <= 3} className="h-12 w-12 rounded-xl bg-white/10 text-2xl active:scale-90" onClick={() => dispatch({ type: 'chooseSymbol', index: i })}>
            {SYMBOLS[s].icon}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Modal onClose={cancel}>
      <div className="mb-3 font-black text-white">{title}</div>
      <div className="flex flex-col gap-2">{body}</div>
      <button className="btn-ghost mt-3 w-full" onClick={cancel}>Cancel</button>
    </Modal>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose}>
      <h3 className="mb-2 text-xl font-black text-amber-300">How to play</h3>
      <div className="space-y-2 text-sm text-zinc-300">
        <p><b>Each turn</b> you roll your dice and the slot reels spin. Use dice directly, or <b>slot</b> them into a reel to force a symbol (⚔️→🗡️, 🛡️→🛡️, 🪙→🪙, 🧪→🧪, ✴️→✴️).</p>
        <p><b>Lock</b> a reel to keep it through a respin, <b>Nudge</b> it one step up/down. Then hit <b>FIRE</b> to resolve the payline.</p>
        <p><b>Chains:</b> adjacent matching symbols combo. 2 in a row = ×1.25 per symbol, 3 = ×1.75 + <b>Critical Burst</b> (bonus spin), 4 = ×2.25, 5 = ×3. ✴️ is wild and adds +0.5.</p>
        <p><b>Dagger Barrage:</b> every 🗡️ landed builds Edge. 2+ daggers in a row fire n + Edge/2 hits that pierce 50% of block. Edge resets.</p>
        <p>Watch the <b>enemy intent</b> (⚔️ attack, 🛡️ block, 💫 weak, 🧷 jam adds blanks, ☠️ poison, ⚡ charge = double next hit).</p>
        <p>Win → coins + booster pack. Spend gold in the shop. After a boss you may <b>Prestige</b> to bank shards and unlock Ascensions. Death converts your score into shards.</p>
      </div>
      <button className="btn-gold mt-4 w-full" onClick={onClose}>Got it</button>
    </Modal>
  );
}
