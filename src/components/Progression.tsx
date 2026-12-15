import { Sprite } from '../art/Sprite';
import { RELICS, SYMBOLS } from '../game/data';
import { evolutionReady, hasNode, setCount, setTier, skillCooldown, skillUsable, ultUsable, type Action } from '../game/engine';
import {
  EVOLUTIONS, MASTERY_PERKS, MASTERY_XP, SET_STEPS, SETS, SKILLS, TALENT_TAG_NAME, TALENTS, TREE, ULT_MAX, ULTS, type SetId, type TreeNodeDef,
} from '../game/progression';
import { RINGS } from '../game/rings';
import type { ArchetypeId, Meta, Run } from '../game/types';
import { Modal, Title } from './common';
import { hold, symInfo } from './Info';

type D = (a: Action) => void;

/** XP-Leiste (3px cyan) + Skill- und Ult-Taste (44×44) unter dem Helden. */
export function SkillHud({ run, meta, dispatch }: { run: Run; meta: Meta; dispatch: D }) {
  const c = run.combat!;
  const sk = SKILLS[run.archetype];
  const ult = ULTS[run.archetype];
  const canSkill = skillUsable(run);
  const canUlt = ultUsable(run);
  const pct = Math.min(100, (c.ultCharge / ULT_MAX) * 100);
  const cost = [sk.goldCost ? `${sk.goldCost}G` : '', sk.hpCost ? `${sk.hpCost}LP` : ''].filter(Boolean).join(' ');
  return (
    <div className="flex flex-col gap-1">
      <div className="h-[3px] w-full bg-ink" title={`Stufe ${run.lv}: ${run.xp}/${run.xpToNext} EP`}>
        <div className="h-full bg-cyan" style={{ width: `${Math.min(100, (run.xp / run.xpToNext) * 100)}%` }} />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="shrink-0" {...hold(() => ({ title: sk.name, sub: `Skill · Abklingzeit ${skillCooldown(meta, run)} Züge${cost ? ` · Kosten ${cost}` : ''}`, desc: sk.desc }))}>
        <button
          className="relative flex h-11 w-11 shrink-0 flex-col items-center justify-center bg-[#3e8948] font-pixel text-[6px] leading-tight text-white disabled:pointer-events-none disabled:opacity-40"
          style={{ boxShadow: '0 0 0 3px #140c1c, inset 0 -4px 0 rgba(0,0,0,.35)' }}
          disabled={!canSkill}
          onClick={() => dispatch({ type: 'useSkill' })}
          title={`${sk.name}: ${sk.desc}`}
        >
          <span>SKILL</span>
          <span className="text-[9px]">{c.skillCd > 0 ? c.skillCd : '★'}</span>
          {cost && <span className="text-gold">{cost}</span>}
        </button>
        </span>
        <span className="shrink-0" {...hold(() => ({ title: ult.name, sub: `Ultimative · ${Math.floor(pct)}% geladen`, desc: <>{ult.desc}<br /><span className="text-white/45">Lädt: +25 Kritischer Ausbruch, +20 Kill, +15 Auslösung. 1× pro Zug.</span></> }))}>
        <button
          className={`relative flex h-11 w-11 shrink-0 flex-col items-center justify-center overflow-hidden bg-ink font-pixel text-[6px] text-white disabled:pointer-events-none disabled:opacity-60 ${canUlt ? 'glow' : ''}`}
          style={{ boxShadow: '0 0 0 3px #140c1c' }}
          disabled={!canUlt}
          onClick={() => dispatch({ type: 'useUlt' })}
          title={`${ult.name}: ${ult.desc}`}
        >
          <span className="absolute inset-x-0 bottom-0 bg-violet" style={{ height: `${pct}%` }} />
          <span className="relative">ULT</span>
          <span className="relative text-[9px]">{Math.floor(pct)}%</span>
        </button>
        </span>
        <div className="min-w-0 flex-1 text-[8px] leading-tight text-white/70">
          <div className="truncate font-pixel text-[6px] text-cyan">ST {run.lv} · {sk.name.toUpperCase()}</div>
          <div className="line-clamp-2">{c.ultCharge >= ULT_MAX ? `ULT: ${ult.desc}` : sk.desc}</div>
          {hasNode(meta, 'S5') && c.skillCd > 0 && !c.cb.s5 && run.hp > 5 && (
            <button className="mt-0.5 bg-blood px-1 font-pixel text-[6px] text-white" onClick={() => dispatch({ type: 'resetSkill' })}>−5 LP: CD ZURÜCK</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Symbolwahl für Dietrich (eine Walze) und Vorsehung (alle Walzen nacheinander). */
export function TargetPicker({ run, dispatch }: { run: Run; dispatch: D }) {
  const c = run.combat;
  if (!c || (c.pendingTarget !== 'symbol' && c.pendingTarget !== 'providence') || c.targetReel === undefined) return null;
  const strip = c.strips[c.targetReel];
  const seen = new Set<string>();
  const options = strip.map((s, i) => ({ s, i })).filter(({ s }) => (seen.has(s) ? false : (seen.add(s), true)));
  return (
    <Modal onClose={() => dispatch({ type: 'targetSkill', index: -1 })}>
      <Title className="mb-2 text-[12px]">
        {c.pendingTarget === 'providence' ? `VORSEHUNG · WALZE ${c.targetReel + 1}/${c.reels.length}` : `DIETRICH · WALZE ${c.targetReel + 1}`}
      </Title>
      <div className="flex flex-wrap gap-2">
        {options.map(({ s, i }) => (
          <button key={s} className="flex w-20 flex-col items-center gap-1 bg-ink p-2 active:translate-y-0.5" onClick={() => dispatch({ type: 'targetSkill', index: i })} {...hold(() => symInfo(s))}>
            <Sprite name={s} size={36} />
            <span className="font-pixel text-[6px] text-white">{SYMBOLS[s].name.toUpperCase()}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export function LevelUpModal({ run, dispatch }: { run: Run; dispatch: D }) {
  const lu = run.levelUp;
  if (!lu) return null;
  return (
    <Modal wide>
      <Title className="text-[14px]">STUFE {run.lv}! WÄHLE EIN TALENT</Title>
      <p className="mb-3 text-[10px] text-white/55">{lu.queue > 1 ? `Noch ${lu.queue} Wahlen offen.` : 'Talente gelten für diesen Lauf.'}</p>
      <div className="grid grid-cols-3 gap-3">
        {lu.options.map((id, i) => {
          const t = TALENTS[id];
          const rank = run.talents[id] ?? 0;
          return (
            <button key={id} className="flex flex-col gap-1.5 bg-plum2 p-3 text-left active:translate-y-0.5" style={{ boxShadow: '0 0 0 3px #140c1c' }} onClick={() => dispatch({ type: 'pickTalent', index: i })}>
              <span className="font-pixel text-[6px] text-cyan">{TALENT_TAG_NAME[t.tag].toUpperCase()}</span>
              <span className="font-pixel text-[8px] text-gold">{t.name.toUpperCase()}</span>
              <span className="text-[10px] leading-tight text-white/80">{t.desc}</span>
              <span className="mt-auto font-pixel text-[6px] text-white/50">RANG {rank} → {rank + 1} / {t.maxRank}</span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

const BRANCHES: { id: TreeNodeDef['branch']; name: string; color: string }[] = [
  { id: 'manipulation', name: 'MANIPULATION', color: '#2ce8f5' },
  { id: 'combat', name: 'KAMPF', color: '#e43b44' },
  { id: 'vault', name: 'TRESOR', color: '#feae34' },
  { id: 'shadow', name: 'SCHATTEN', color: '#c050ff' },
];

/** Meta-Baum „Casino-Lizenz“. */
export function LicenseModal({ meta, dispatch, onClose }: { meta: Meta; dispatch: D; onClose: () => void }) {
  const owned = (id: string) => meta.unlockedNodes.includes(id);
  const node = (n: TreeNodeDef, color: string) => {
    const has = owned(n.id);
    const open = n.requires.every(owned);
    const afford = meta.shards >= n.cost;
    return (
      <button
        key={n.id}
        disabled={has || !open || !afford}
        onClick={() => dispatch({ type: 'unlockNode', id: n.id })}
        className={`flex flex-col gap-0.5 p-1.5 text-left ${has ? 'bg-plum2' : 'bg-ink'} ${!has && !open ? 'opacity-35' : ''}`}
        style={{ boxShadow: `0 0 0 2px ${has ? color : n.isKeystone ? '#fee761' : '#3a2c55'}` }}
      >
        <span className="flex items-center justify-between gap-1 font-pixel text-[6px]" style={{ color: has ? color : '#fff' }}>
          <span>{n.id} {n.isKeystone ? '★ ' : ''}{n.name.toUpperCase()}</span>
          <span className={has ? 'text-white/50' : afford ? 'text-cyan' : 'text-white/40'}>{has ? '✓' : `${n.cost}`}</span>
        </span>
        <span className="text-[8px] leading-tight text-white/70">{n.desc}</span>
      </button>
    );
  };
  const root = TREE.find((n) => n.id === 'L0')!;
  return (
    <Modal onClose={onClose} wide>
      <div className="mb-2 flex items-center justify-between">
        <Title className="text-[14px]">CASINO-LIZENZ</Title>
        <span className="flex items-center gap-1 font-pixel text-[10px] text-cyan"><Sprite name="shard" size={14} /> {meta.shards}</span>
      </div>
      <div className="mb-2">{node(root, '#fee761')}</div>
      <div className="grid grid-cols-4 gap-2">
        {BRANCHES.map((b) => (
          <div key={b.id} className="flex flex-col gap-1.5">
            <span className="font-pixel text-[7px]" style={{ color: b.color }}>{b.name}</span>
            {TREE.filter((n) => n.branch === b.id).map((n) => node(n, b.color))}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[9px] text-white/45">★ = Schlüsselknoten. Knoten gelten dauerhaft für alle Helden.</p>
    </Modal>
  );
}

/** Meisterschaft im Heldenmenü. */
export function MasteryInfo({ meta, hero, dispatch }: { meta: Meta; hero: ArchetypeId; dispatch: D }) {
  const ms = meta.heroMastery[hero] ?? { xp: 0, lv: 1, loadout: 0 };
  const next = MASTERY_XP[ms.lv + 1];
  return (
    <div className="px-panel flex shrink-0 flex-col gap-1.5 p-3">
      <div className="flex items-center justify-between">
        <span className="font-pixel text-[8px] text-gold">MEISTERSCHAFT ST {ms.lv}/5</span>
        <span className="font-pixel text-[7px] text-white/55">{next ? `${ms.xp}/${next} EP` : 'MAX'}</span>
      </div>
      <div className="h-[3px] bg-ink"><div className="h-full bg-gold" style={{ width: `${next ? Math.min(100, (ms.xp / next) * 100) : 100}%` }} /></div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[8px]">
        {[2, 3, 4, 5].map((l) => (
          <span key={l} className={ms.lv >= l ? 'text-white' : 'text-white/35'}>{ms.lv >= l ? '✓' : '·'} {l}: {MASTERY_PERKS[l]}</span>
        ))}
      </div>
      {ms.lv >= 2 && (
        <div className="flex gap-1.5">
          {([0, 1] as const).map((l) => (
            <button key={l} className={`px-btn flex-1 py-1 text-[7px] ${ms.loadout === l ? '' : 'btn-dark'}`} onClick={() => dispatch({ type: 'setLoadout', hero, loadout: l })}>
              WÜRFEL {l === 0 ? 'A' : 'B'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Talente, Set-Boni und Evolutionen für die Tasche. */
export function BuildInfo({ run, meta }: { run: Run; meta: Meta }) {
  const talents = Object.entries(run.talents).filter(([, r]) => r > 0);
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="font-pixel text-[9px] text-cyan">STUFE {run.lv} · {run.xp}/{run.xpToNext} EP · SKILL-CD {skillCooldown(meta, run)}</div>
      <div className="flex flex-wrap gap-1.5">
        {talents.length === 0 && <span className="text-[10px] text-white/45">Noch keine Talente – steige durch Kämpfe auf.</span>}
        {talents.map(([id, r]) => (
          <span key={id} className="bg-ink px-1.5 py-1 text-[9px]" {...hold(() => ({ title: TALENTS[id]?.name ?? id, sub: `Talent · Rang ${r}/${TALENTS[id]?.maxRank}`, desc: TALENTS[id]?.desc ?? '' }))}>
            <span className="font-pixel text-[7px] text-gold">{TALENTS[id]?.name.toUpperCase()}</span> {r}/{TALENTS[id]?.maxRank}
          </span>
        ))}
      </div>
      <div className="font-pixel text-[8px] text-white/70">SET-BONI (3 / 5 / 7 TEILE)</div>
      <div className="grid grid-cols-2 gap-1.5">
        {(Object.keys(SETS) as SetId[]).map((k) => {
          const n = setCount(run, k);
          const t = setTier(run, k);
          return (
            <div key={k} className="bg-ink p-1.5 text-[8px] leading-tight">
              <span className="font-pixel text-[7px] text-gold">{SETS[k].name.toUpperCase()} {n}</span>
              {SETS[k].tiers.map((d, i) => (
                <div key={i} className={t > i ? 'text-white' : 'text-white/35'}>{t > i ? '✓' : SET_STEPS[i]} {d}</div>
              ))}
            </div>
          );
        })}
      </div>
      <div className="font-pixel text-[8px] text-white/70">EVOLUTIONEN</div>
      <div className="flex flex-col gap-1">
        {EVOLUTIONS.map((ev) => {
          const done = run.evolutions.includes(ev.id);
          const parts = [...(ev.reqRelics ?? []).map((r) => RELICS[r]?.name), ...(ev.reqRings ?? []).map((r) => RINGS[r]?.name)];
          if (ev.reqSymbol) parts.push(`${SYMBOLS[ev.reqSymbol.id as keyof typeof SYMBOLS].name} St ${ev.reqSymbol.minLv}`);
          return (
            <div key={ev.id} className={`text-[8px] ${done ? 'text-gold' : evolutionReady(run, ev.id) ? 'text-cyan' : 'text-white/45'}`}>
              {done ? '✓' : '·'} <span className="font-pixel text-[7px]">{ev.name.toUpperCase()}</span>: {parts.join(' + ')} ({ev.cond})
            </div>
          );
        })}
      </div>
    </div>
  );
}
