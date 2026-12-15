import { useState, type Dispatch, type ReactNode } from 'react';
import { Glyph, RingGlyph } from '../art/icons';
import { COMBO_ORDER as COMBO_LIST, COMBOS, RARITY, RELICS, SYMBOLS } from '../game/data';
import { bagCounts, MIN_BAG, rerollPrice, sellValue, type Action } from '../game/engine';
import { comboBase } from '../game/score';
import { RINGS } from '../game/rings';
import type { ComboId, PackKind, PackOption, Run, ShopItem, Sym } from '../game/types';
import { Gold, Modal, Rarity, RelicIcon, SymTile, Title } from './common';
import { bagInfo, comboInfo, hold, relicInfo, ringInfo, symInfo, type Info } from './Info';
import { levelTitle, RingRail } from './Play';

const PACKS: Record<PackKind, { name: string; desc: string; icon: string }> = {
  symbol: { name: 'Symbol-Pack', desc: 'Wähle 1 von 3 Symbolen – sie kommen in deinen Automaten.', icon: 'seven' },
  plan: { name: 'Bauplan-Pack', desc: 'Wähle 1 von 3 Kombos und verbessere sie um eine Stufe.', icon: 'plan' },
  ring: { name: 'Ring-Pack', desc: 'Wähle 1 von 3 Ringen.', icon: 'ring' },
  relic: { name: 'Relikt-Pack', desc: 'Wähle 1 von 3 Relikten.', icon: 'crown' },
};

const SERVICES = {
  remove: { name: 'Symbol entfernen', desc: 'Entferne ein Symbol aus deinem Automaten – z. B. eine Niete.', icon: 'blank' },
  upgrade: { name: 'Symbol schleifen', desc: 'Ein Symboltyp gibt dauerhaft +50% Punkte.', icon: 'gem' },
  slot: { name: 'Ringplatz', desc: '+1 Platz für Ringe.', icon: 'box' },
  hand: { name: 'Handgröße +1', desc: 'Der Automat zeigt dir 1 Symbol mehr zur Auswahl (max. 10).', icon: 'reel' },
} as const;

function itemView(it: ShopItem, run: Run): { name: string; desc: string; rarity?: number; icon: ReactNode; info: () => Info } {
  switch (it.kind) {
    case 'ring': {
      const g = RINGS[it.ring];
      return { name: g.name, desc: g.desc, rarity: g.rarity, icon: <span className="inv"><RingGlyph rarity={g.rarity} size={40} /></span>, info: () => ringInfo(it.ring) };
    }
    case 'relic': {
      const r = RELICS[it.relic];
      return { name: r.name, desc: r.desc, rarity: r.rarity, icon: <span className="inv"><Glyph name={r.icon} size={40} /></span>, info: () => relicInfo(it.relic) };
    }
    case 'pack':
      return { name: PACKS[it.pack].name, desc: PACKS[it.pack].desc, icon: <PackArt kind={it.pack} />, info: () => ({ title: PACKS[it.pack].name, sub: 'Booster-Pack', desc: PACKS[it.pack].desc }) };
    case 'plan':
      return planView(it.combo, run);
    default: {
      const sv = SERVICES[it.service];
      return { name: sv.name, desc: sv.desc, icon: <span className="inv"><Glyph name={sv.icon} size={26} /></span>, info: () => ({ title: sv.name, sub: 'Dienst', desc: sv.desc }) };
    }
  }
}

function planView(c: ComboId, run: Run) {
  const lv = run.comboLv[c] ?? 0;
  const d = COMBOS[c];
  const nb = comboBase(c, lv + 1);
  return {
    name: `Bauplan: ${d.name}`,
    desc: `Stufe ${lv + 1} → ${lv + 2}: ${nb.p} Punkte × ${nb.m} Multi (+${d.lp} / +${d.lm}).`,
    icon: <span className="inv"><Glyph name="plan" size={40} /></span>,
    info: () => comboInfo(c, lv),
  };
}

function PackArt({ kind, size = 46 }: { kind: PackKind; size?: number }) {
  return (
    <span className="lcd shine relative flex items-center justify-center rounded-lg" style={{ width: size * 0.8, height: size, boxShadow: '0 0 0 2px #0f380f, 0 4px 0 #0f380f' }}>
      {kind === 'ring' ? <RingGlyph rarity={1} size={size * 0.6} /> : <Glyph name={PACKS[kind].icon} size={size * 0.6} />}
      <span className="absolute inset-x-1 top-1 h-1 rounded bg-gb1/60" />
    </span>
  );
}

export function ShopView({ run, dispatch }: { run: Run; dispatch: Dispatch<Action> }) {
  const [sel, setSel] = useState(-1);
  const goods = run.shop.filter((i) => i.kind !== 'service');
  const services = run.shop.filter((i) => i.kind === 'service');
  const ring = run.rings[sel];
  return (
    <div className="flex h-full flex-col gap-2 px-3 pb-2">
      <div className="flex items-center gap-3">
        <Title className="text-[18px]">Laden</Title>
        <span className="text-[11px] text-gb2">Nächste: {levelTitle({ ...run, level: run.level + 1 })}</span>
        <div className="ml-auto flex gap-2">
          <button className="px-btn btn-dark" disabled={run.gold < rerollPrice(run)} onClick={() => dispatch({ type: 'reroll' })}>
            Neu würfeln · {rerollPrice(run)} G
          </button>
          <button className="px-btn glow" onClick={() => dispatch({ type: 'leaveShop' })}>Weiter ▶</button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-5 gap-2">
          {goods.map((it, i) => <ItemCard key={it.id} it={it} run={run} delay={i * 60} dispatch={dispatch} />)}
        </div>
        <div className="flex w-[160px] shrink-0 flex-col gap-1.5">
          {services.map((it) => {
            const v = itemView(it, run);
            return (
              <button
                key={it.id}
                className="panel flex min-h-0 flex-1 items-center gap-2 px-2 text-left disabled:opacity-40"
                disabled={it.sold || run.gold < it.price}
                onClick={() => dispatch({ type: 'buy', id: it.id })}
                {...hold(v.info)}
              >
                {v.icon}
                <span className="flex min-w-0 flex-col">
                  <b className="truncate text-[11px] leading-tight text-gbx">{v.name}</b>
                  <span className="num text-[11px] text-gb3">{it.sold ? 'erledigt' : `${it.price} G`}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {ring && (
        <div className="slide-up flex items-center gap-2 rounded-xl bg-gb0/80 px-3 py-1.5 text-[12px]">
          <b className="text-gbx">{RINGS[ring.key].name}</b>
          <span className="text-gb2">{RINGS[ring.key].desc}</span>
          <div className="ml-auto flex gap-1.5">
            <button className="px-btn btn-dark px-2.5 py-1.5" disabled={sel === 0} onClick={() => { dispatch({ type: 'moveRing', from: sel, to: sel - 1 }); setSel(sel - 1); }}>◀</button>
            <button className="px-btn btn-dark px-2.5 py-1.5" disabled={sel >= run.rings.length - 1} onClick={() => { dispatch({ type: 'moveRing', from: sel, to: sel + 1 }); setSel(sel + 1); }}>▶</button>
            <button className="px-btn px-2.5 py-1.5" onClick={() => { dispatch({ type: 'sellRing', index: sel }); setSel(-1); }}>Verkaufen +{sellValue(ring.key)} G</button>
          </div>
        </div>
      )}
      <RingRail run={run} selected={sel} onPick={(i) => setSel(sel === i ? -1 : i)} />
      {run.pending && <PendingModal run={run} dispatch={dispatch} />}
    </div>
  );
}

function ItemCard({ it, run, delay, dispatch }: { it: ShopItem; run: Run; delay: number; dispatch: Dispatch<Action> }) {
  const v = itemView(it, run);
  const label = it.kind === 'ring' ? 'Ring' : it.kind === 'relic' ? 'Relikt' : it.kind === 'plan' ? 'Bauplan' : 'Pack';
  return (
    <div className={`panel card-in flex min-h-0 flex-col items-center gap-1 p-2 text-center ${it.sold ? 'opacity-35' : ''}`} style={{ animationDelay: `${delay}ms` }} {...hold(v.info)}>
      <span className="text-[9px] font-bold uppercase tracking-wider text-gb2">{label}</span>
      <div className="flex h-[48px] items-center">{v.icon}</div>
      <b className="text-[12px] leading-tight text-gbx">{v.name}</b>
      {v.rarity !== undefined && <Rarity r={v.rarity} />}
      <span className="scroll-thin min-h-0 flex-1 overflow-y-auto text-[10.5px] leading-snug text-gb3">{v.desc}</span>
      <button className="px-btn w-full px-1 py-1.5" disabled={it.sold || run.gold < it.price} onClick={() => dispatch({ type: 'buy', id: it.id })}>
        {it.sold ? 'Gekauft' : <span className="inline-flex items-center gap-1">Kaufen · {it.price} G</span>}
      </button>
    </div>
  );
}

// ================================================================ Packs

function optionView(o: PackOption, run: Run): { name: string; desc: string; rarity?: number; icon: ReactNode; info: () => Info } {
  if (o.kind === 'symbol') return { name: `${o.count > 1 ? `${o.count}× ` : ''}${SYMBOLS[o.sym].name}`, desc: SYMBOLS[o.sym].desc, icon: <SymTile sym={o.sym} size={58} info={false} />, info: () => symInfo(o.sym) };
  if (o.kind === 'ring') {
    const g = RINGS[o.ring];
    return { name: g.name, desc: g.desc, rarity: g.rarity, icon: <span className="inv"><RingGlyph rarity={g.rarity} size={58} /></span>, info: () => ringInfo(o.ring) };
  }
  if (o.kind === 'plan') return planView(o.combo, run);
  const r = RELICS[o.relic];
  return { name: r.name, desc: r.desc, rarity: r.rarity, icon: <span className="inv"><Glyph name={r.icon} size={58} /></span>, info: () => relicInfo(o.relic) };
}

export function PackView({ run, dispatch }: { run: Run; dispatch: Dispatch<Action> }) {
  const pack = run.pack;
  if (!pack) return null;
  return (
    <div className="flex h-full flex-col items-center gap-3 px-3 pb-3">
      <div className="flex items-center gap-3">
        <PackArt kind={pack.kind} size={34} />
        <Title className="text-[18px]">{PACKS[pack.kind].name}</Title>
        <span className="text-[12px] text-gb2">Wähle eins</span>
      </div>
      <div className="flex min-h-0 flex-1 items-stretch justify-center gap-3">
        {pack.options.map((o, i) => {
          const v = optionView(o, run);
          return (
            <button
              key={i}
              className="panel card-in flex w-[190px] flex-col items-center gap-1.5 p-3 text-center transition-transform active:scale-95"
              style={{ animationDelay: `${i * 130}ms` }}
              onClick={() => dispatch({ type: 'pickOption', index: i })}
              {...hold(v.info)}
            >
              <div className="flex h-[66px] items-center">{v.icon}</div>
              <b className="text-[14px] leading-tight text-gbx">{v.name}</b>
              {v.rarity !== undefined && <span className="flex items-center gap-1.5 text-[10px] text-gb2"><Rarity r={v.rarity} />{RARITY[v.rarity]}</span>}
              <span className="text-[11.5px] leading-snug text-gb3">{v.desc}</span>
              <span className="px-btn mt-auto w-full py-1.5">Nehmen</span>
            </button>
          );
        })}
      </div>
      <button className="px-btn btn-ghost" onClick={() => dispatch({ type: 'skipPack' })}>Überspringen</button>
      {run.pending && <PendingModal run={run} dispatch={dispatch} />}
    </div>
  );
}

// ================================================================ Auswahl-Dialoge

/** Alle Symbole des Automaten als Raster (gruppiert). */
export function BagGrid({ run, size = 30, onTile }: { run: Run; size?: number; onTile?: (index: number) => void }) {
  const order = bagCounts(run.bag).map(([y]) => y);
  const tiles = run.bag.map((sym, i) => ({ sym, i })).sort((a, b) => order.indexOf(a.sym) - order.indexOf(b.sym));
  return (
    <div className="flex flex-wrap gap-1">
      {tiles.map(({ sym, i }) => (
        onTile
          ? <button key={i} className="rounded-[9px] transition-transform active:scale-90" onClick={() => onTile(i)}><SymTile sym={sym} size={size} level={run.symLevels[sym]} info={false} /></button>
          : <SymTile key={i} sym={sym} size={size} level={run.symLevels[sym]} />
      ))}
    </div>
  );
}

export function PendingModal({ run, dispatch }: { run: Run; dispatch: Dispatch<Action> }) {
  const p = run.pending!;
  const cancel = () => dispatch({ type: 'cancelPending' });
  let title = '';
  let body: ReactNode = null;
  if (p.kind === 'removeSymbol') {
    title = `Welches Symbol entfernen? (${run.bag.length} im Automaten, mind. ${MIN_BAG})`;
    body = <BagGrid run={run} size={36} onTile={(i) => dispatch({ type: 'chooseSymbol', index: i })} />;
  } else if (p.kind === 'upgradeSymbol') {
    title = 'Welches Symbol schleifen? (+50% Punkte)';
    const syms = [...new Set(run.bag)].filter((y) => y !== 'blank' && y !== 'wild');
    body = (
      <div className="flex flex-wrap justify-center gap-2">
        {syms.map((y) => (
          <button key={y} className="flex w-[72px] flex-col items-center gap-1 rounded-xl bg-gb0/60 p-1.5 active:bg-gb1" onClick={() => dispatch({ type: 'chooseSymType', sym: y })}>
            <SymTile sym={y} size={42} level={run.symLevels[y]} info={false} />
            <span className="text-[10px] font-bold text-gb3">{SYMBOLS[y].name}</span>
          </button>
        ))}
      </div>
    );
  } else {
    title = `Ringe voll – welcher weicht für ${RINGS[p.ring].name}?`;
    body = (
      <div className="flex flex-wrap justify-center gap-2">
        {run.rings.map((r, i) => (
          <button key={r.uid} className="inv flex w-[96px] flex-col items-center gap-0.5 rounded-xl bg-gb0/60 p-1.5 active:bg-gb1" onClick={() => dispatch({ type: 'chooseRingReplace', index: i })} {...hold(() => ringInfo(r.key, r.grow))}>
            <RingGlyph rarity={RINGS[r.key].rarity} size={32} />
            <span className="text-[10.5px] font-bold leading-tight text-gbx">{RINGS[r.key].name}</span>
            <span className="text-[9.5px] text-gb2">Verkauf +{sellValue(r.key)} G</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <Modal onClose={cancel} wide>
      <Title className="mb-2 text-[15px]">{title}</Title>
      <div className="flex flex-col gap-1.5">{body}</div>
      <button className="px-btn btn-dark mt-3 w-full" onClick={cancel}>Abbrechen</button>
    </Modal>
  );
}

export function BagModal({ run, onClose }: { run: Run; onClose: () => void }) {
  const lv = Object.entries(run.symLevels).filter(([, v]) => v) as [Sym, number][];
  return (
    <Modal onClose={onClose} wide>
      <div className="mb-2 flex items-center gap-3">
        <Title className="text-[17px]">Tasche</Title>
        <Gold n={run.gold} className="text-[13px] text-gbx" />
        <span className="text-[12px] font-bold text-gb3">Hand {run.handSize}</span>
        {run.permMult > 1 && <span className="text-[12px] font-bold text-gbx">Dauer-Multi {Math.round(run.permMult * 100) / 100}×</span>}
        <button className="px-btn btn-dark ml-auto px-3 py-1.5" onClick={onClose}>Schließen</button>
      </div>
      <div className="text-[10px] font-bold uppercase text-gb2" {...hold(() => bagInfo(run.bag, run.symLevels))}>Automat ({run.bag.length} Symbole)</div>
      <div className="mt-1"><BagGrid run={run} size={28} /></div>
      <div className="mt-3 text-[10px] font-bold uppercase text-gb2">Kombos (Punkte × Multi)</div>
      <div className="mt-1 grid grid-cols-3 gap-1.5">
        {COMBO_LIST.map((c) => {
          const l = run.comboLv[c] ?? 0;
          const b = comboBase(c, l);
          return (
            <div key={c} className="flex items-center justify-between rounded-lg bg-gb0/60 px-2 py-1 text-[11px]" {...hold(() => comboInfo(c, l))}>
              <b className="text-gbx">{COMBOS[c].name}{l > 0 && <span className="ml-1 text-[9px] text-gb2">St. {l + 1}</span>}</b>
              <span className="num text-gb3">{b.p} × {b.m}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 text-[10px] font-bold uppercase text-gb2">Ringe (wirken links → rechts · im Laden antippen zum Verschieben)</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {run.rings.length === 0 && <span className="text-[12px] text-gb2">Noch keine Ringe.</span>}
        {run.rings.map((r) => (
          <div key={r.uid} className="inv flex items-center gap-1.5 rounded-xl bg-gb0/60 px-2 py-1" {...hold(() => ringInfo(r.key, r.grow))}>
            <RingGlyph rarity={RINGS[r.key].rarity} size={24} />
            <span className="flex flex-col">
              <b className="text-[11px] text-gbx">{RINGS[r.key].name}</b>
              <span className="text-[10px] text-gb3">{RINGS[r.key].desc}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 text-[10px] font-bold uppercase text-gb2">Relikte</div>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {run.relics.length === 0 && <span className="text-[12px] text-gb2">Noch keine Relikte.</span>}
        {run.relics.map((r) => (
          <div key={r} className="flex items-center gap-1.5 rounded-xl bg-gb0/60 py-1 pl-1 pr-2">
            <RelicIcon id={r} size={20} />
            <span className="flex flex-col">
              <b className="text-[11px] text-gbx">{RELICS[r].name}</b>
              <span className="text-[10px] text-gb3">{RELICS[r].desc}</span>
            </span>
          </div>
        ))}
      </div>
      {lv.length > 0 && (
        <>
          <div className="mt-3 text-[10px] font-bold uppercase text-gb2">Geschliffene Symbole</div>
          <div className="mt-1 flex flex-wrap gap-2">
            {lv.map(([y, v]) => <span key={y} className="flex items-center gap-1 text-[11px]"><SymTile sym={y} size={26} level={v} /> +{v * 50}%</span>)}
          </div>
        </>
      )}
    </Modal>
  );
}
