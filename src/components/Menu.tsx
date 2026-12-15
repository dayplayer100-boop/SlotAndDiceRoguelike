import { useState, type Dispatch } from 'react';
import { Glyph } from '../art/icons';
import { MACHINE_ORDER, MACHINES, RELICS } from '../game/data';
import { FINAL_LEVEL, type Action } from '../game/engine';
import { fmt } from '../game/format';
import { RINGS } from '../game/rings';
import type { GameState, MachineId, Run, Sym } from '../game/types';
import { Modal, SymTile, Title } from './common';
import { hold, type Info } from './Info';
import { SummaryPanel } from './Play';

const ASC_TEXT = 'Jede Stufe: Ziele +20%. Ab Stufe 2: 1 Gold weniger pro Ebene. Ab Stufe 6: Boss-Ebenen 1 Dreh weniger.';

const machineInfo = (id: MachineId): Info => {
  const m = MACHINES[id];
  const extra = [...m.relics.map((r) => `Relikt: ${RELICS[r].name}`), ...(m.ring ? [`Ring: ${RINGS[m.ring].name}`] : [])];
  return {
    title: m.name,
    sub: `${m.reels.length} Walzen${m.cost ? ` · ${m.cost} Splitter` : ''}`,
    icon: <span className="lcd flex h-16 w-16 items-center justify-center rounded-2xl"><Glyph name="reel" size={50} /></span>,
    desc: <>{m.desc}{extra.length > 0 && <><br /><b className="text-gbx">Start: {extra.join(', ')}</b></>}</>,
  };
};

export function MenuView({ state, dispatch, onHelp, onSettings, onContinue, updateBadge }: {
  state: GameState; dispatch: Dispatch<Action>; onHelp: () => void; onSettings: () => void; onContinue: () => void; updateBadge: boolean;
}) {
  const meta = state.meta;
  const [sel, setSel] = useState<MachineId>(() => (state.run?.machine && meta.unlocked.includes(state.run.machine) ? state.run.machine : 'classic'));
  const [asc, setAsc] = useState(meta.maxAscension);
  const [confirm, setConfirm] = useState(false);
  const active = state.run && !state.run.summary ? state.run : null;
  const unlocked = meta.unlocked.includes(sel);
  const start = () => {
    if (active) dispatch({ type: 'abandonRun' });
    dispatch({ type: 'startRun', machine: sel, ascension: Math.min(asc, meta.maxAscension) });
    setConfirm(false);
    onContinue();
  };
  return (
    <div className="flex h-full gap-4 p-4">
      <div className="flex w-[250px] shrink-0 flex-col gap-2">
        <div className="pop">
          <h1 className="font-logo text-[22px] leading-[1.25] text-gbx text-glow">REEL<br />ROGUE</h1>
          <span className="text-[11px] font-semibold text-gb2">Der Automat mit Ebenen</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          <Stat label="Splitter" value={<span className="inline-flex items-center gap-1"><span className="inv"><Glyph name="shard" size={14} /></span>{fmt(meta.shards)}</span>} />
          <Stat label="Beste Ebene" value={meta.bestLevel ? String(meta.bestLevel) : '–'} />
          <Stat label="Bester Dreh" value={meta.bestSpin ? fmt(meta.bestSpin) : '–'} />
          <Stat label="Läufe · Prestige" value={`${meta.runs} · ${meta.prestiges}`} />
        </div>
        <div className="mt-auto flex flex-col gap-2">
          {active && (
            <button className="px-btn glow text-[14px]" onClick={onContinue}>
              Weiter · {MACHINES[active.machine].name} E{active.level}
            </button>
          )}
          <button className={`px-btn ${active ? 'btn-dark' : 'glow text-[14px]'}`} disabled={!unlocked} onClick={() => (active ? setConfirm(true) : start())}>
            Neuer Lauf{asc > 0 ? ` · Stufe ${asc}` : ''}
          </button>
          <div className="flex gap-2">
            <button className="px-btn btn-dark flex-1" onClick={onHelp}>Anleitung</button>
            <button className="px-btn btn-dark relative flex-1" onClick={onSettings}>
              Optionen{updateBadge && <span className="blink absolute -right-1 -top-1 h-3 w-3 rounded-full bg-gbx" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-3">
          <Title className="text-[15px]">Automat wählen</Title>
          <div className="ml-auto flex items-center gap-1.5" {...hold(() => ({ title: 'Schwierigkeit', sub: `freigeschaltet bis Stufe ${meta.maxAscension}`, desc: <>{ASC_TEXT}<br />Gewinne auf deiner höchsten Stufe, um die nächste freizuschalten.</> }))}>
            <span className="text-[10px] font-bold uppercase text-gb2">Stufe</span>
            <button className="px-btn btn-dark px-2.5 py-1" disabled={asc <= 0} onClick={() => setAsc(asc - 1)}>−</button>
            <span className="num w-6 text-center text-[16px] text-gbx">{asc}</span>
            <button className="px-btn btn-dark px-2.5 py-1" disabled={asc >= meta.maxAscension} onClick={() => setAsc(asc + 1)}>+</button>
          </div>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-2">
          {MACHINE_ORDER.map((id, i) => {
            const m = MACHINES[id];
            const own = meta.unlocked.includes(id);
            const syms = [...new Set(m.reels.flat())].filter((y) => y !== 'blank').slice(0, 5) as Sym[];
            return (
              <button
                key={id}
                className={`panel card-in relative flex flex-col gap-1 p-2 text-left transition-all ${sel === id ? 'chain-glow' : ''} ${own ? '' : 'opacity-70'}`}
                style={{ animationDelay: `${i * 50}ms` }}
                onClick={() => setSel(id)}
                {...hold(() => machineInfo(id))}
              >
                <div className="flex items-center justify-between">
                  <b className="text-[13px] text-gbx">{m.name}</b>
                  <span className="text-[9px] font-bold text-gb2">{m.reels.length} Walzen</span>
                </div>
                <div className="flex gap-1">{syms.map((y) => <SymTile key={y} sym={y} size={22} info={false} />)}</div>
                <span className="line-clamp-2 text-[10px] leading-snug text-gb3">{m.desc}</span>
                {!own && (
                  <span
                    className="px-btn mt-auto px-2 py-1 text-center text-[10px]"
                    aria-disabled={meta.shards < m.cost}
                    style={meta.shards < m.cost ? { filter: 'saturate(.2) brightness(.6)' } : undefined}
                    onClick={(e) => { e.stopPropagation(); if (meta.shards >= m.cost) dispatch({ type: 'buyMachine', id }); }}
                  >
                    Freischalten · {m.cost} Splitter
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {confirm && (
        <Modal onClose={() => setConfirm(false)}>
          <Title className="mb-2 text-[16px]">Laufenden Lauf aufgeben?</Title>
          <p className="text-[12px] text-gb3">Du bekommst die Splitter für die erreichte Ebene. Dann startet ein neuer Lauf mit {MACHINES[sel].name}.</p>
          <div className="mt-3 flex gap-2">
            <button className="px-btn btn-dark flex-1" onClick={() => setConfirm(false)}>Abbrechen</button>
            <button className="px-btn flex-1" onClick={start}>Aufgeben & starten</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-lg bg-gb0/60 px-2 py-1">
      <span className="text-[9px] font-bold uppercase text-gb2">{label}</span>
      <span className="num text-[13px] text-gbx">{value}</span>
    </div>
  );
}

export function VictoryView({ run, dispatch, onMenu }: { run: Run; dispatch: Dispatch<Action>; onMenu: () => void }) {
  if (run.summary) return <div className="relative h-full"><SummaryPanel run={run} dispatch={dispatch} onMenu={onMenu} /></div>;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
      <Title className="pop text-[26px]">Automat geknackt!</Title>
      <p className="max-w-md text-[13px] text-gb3">Alle {FINAL_LEVEL} Ebenen geschafft. Auszahlen bringt Splitter, Prestige und schaltet die nächste Schwierigkeitsstufe frei – oder du spielst endlos weiter, bis der Automat dich schlägt.</p>
      <div className="flex gap-3">
        <button className="px-btn btn-dark text-[14px]" onClick={() => dispatch({ type: 'endless' })}>Endlos weiter</button>
        <button className="px-btn glow shine text-[14px]" onClick={() => dispatch({ type: 'cashOut' })}>Auszahlen</button>
      </div>
    </div>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Ziel', 'Jede Ebene hat ein Punkteziel und meist 4 Drehs. Erreichst du es, gibt es Gold und den Laden. Sonst ist der Lauf vorbei.'],
    ['Drehen', '„Dreh“ startet alle Walzen. Tippe eine Walze an, um sie anzuhalten – oder „Stopp“ für die nächste von links. Gutes Timing zählt.'],
    ['Wertung', 'Die mittlere Linie zählt. Jedes Symbol bringt Punkte. Gleiche Nachbarn bilden Ketten: jedes Symbol zählt mehrfach, dazu Multi. Regenbogen passt zu allem, Nieten trennen.'],
    ['Punkte × Multi', 'Am Ende wird Punkte × Multi zu deinem Ergebnis addiert. Ringe verändern beides – von links nach rechts, die Reihenfolge zählt.'],
    ['Ausbauen', 'Du startest mit 3 Walzen und 1 Gewinnlinie (Mitte). Im Laden kaufst du weitere Walzen (bis 5) und Linien: oben, unten, Diagonalen, V und Dach. Jede Linie wird einzeln gewertet und addiert.'],
    ['Akte', 'Ein Akt hat 3 Ebenen: Kleine, Große und Boss-Ebene mit Sonderregel. Nach Akt 8 hast du gewonnen.'],
    ['Laden', 'Ringe, Relikte, Booster-Packs (neue Symbole für deine Walzen) und Dienste. Gold über 5 bringt Zinsen.'],
    ['Splitter', 'Nach jedem Lauf. Damit schaltest du neue Automaten frei.'],
    ['Infos', 'Lange auf Symbole, Walzen, Ringe oder Relikte drücken zeigt Details.'],
  ];
  return (
    <Modal onClose={onClose} wide>
      <Title className="mb-2 text-[17px]">Anleitung</Title>
      <div className="grid grid-cols-2 gap-2">
        {rows.map(([t, d]) => (
          <div key={t} className="rounded-xl bg-gb0/60 px-3 py-2">
            <b className="text-[12px] text-gbx">{t}</b>
            <p className="text-[11.5px] leading-snug text-gb3">{d}</p>
          </div>
        ))}
      </div>
      <button className="px-btn btn-dark mt-3 w-full" onClick={onClose}>Verstanden</button>
    </Modal>
  );
}
