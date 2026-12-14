import { useEffect, useReducer, useRef, useState } from 'react';
import { ARCHETYPES, RELICS, TOTAL_FLOORS } from './game/data';
import { deserialize, initialState, reduce, SAVE_KEY, serialize } from './game/engine';
import type { FxEvent, GameState } from './game/types';
import { Bar, Modal, RelicRow } from './components/common';
import { CombatView } from './components/Combat';
import { BossClearedView, HelpModal, MenuView, PackView, RewardView, ShopView, SummaryView } from './components/Screens';

function load(): GameState {
  try {
    return deserialize(localStorage.getItem(SAVE_KEY)) ?? initialState();
  } catch {
    return initialState();
  }
}

const TONE: Record<NonNullable<FxEvent['tone']>, string> = {
  dmg: 'text-rose-400',
  block: 'text-sky-300',
  gold: 'text-amber-300',
  poison: 'text-lime-300',
  crit: 'text-fuchsia-300',
  hurt: 'text-red-500',
  heal: 'text-emerald-300',
  info: 'text-zinc-100',
};
const TOP: Record<NonNullable<FxEvent['target']>, string> = { enemy: '16%', player: '7%', center: '40%' };

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, load);
  const [view, setView] = useState<'menu' | 'run'>(() => (state.run && state.run.screen !== 'gameover' && state.run.screen !== 'victory' ? 'run' : 'menu'));
  const [help, setHelp] = useState(false);
  const [relicInfo, setRelicInfo] = useState<string | null>(null);
  const [shake, setShake] = useState<'' | 'shake' | 'shake-big'>('');
  const [flash, setFlash] = useState(0);
  const [hitKey, setHitKey] = useState(0);
  const [popups, setPopups] = useState<FxEvent[]>([]);
  const seen = useRef(state.eventSeq);

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, serialize(state));
    } catch {
      /* storage full or unavailable */
    }
  }, [state]);

  useEffect(() => {
    const fresh = state.events.filter((e) => e.id > seen.current);
    if (fresh.length === 0) return;
    seen.current = Math.max(...fresh.map((e) => e.id));
    const shakes = fresh.filter((e) => e.kind === 'shake');
    if (shakes.length) {
      setShake('');
      requestAnimationFrame(() => setShake(shakes.some((e) => e.big) ? 'shake-big' : 'shake'));
      if (navigator.vibrate) navigator.vibrate(shakes.some((e) => e.big) ? 80 : 30);
    }
    if (fresh.some((e) => e.kind === 'flash')) setFlash((n) => n + 1);
    if (fresh.some((e) => e.kind === 'popup' && e.target === 'enemy' && e.tone === 'dmg')) setHitKey((n) => n + 1);
    setPopups((p) => [...p, ...fresh.filter((e) => e.kind === 'popup')].slice(-10));
    const upTo = seen.current;
    const t = setTimeout(() => {
      setPopups((p) => p.filter((e) => e.id > upTo));
      dispatch({ type: 'clearEvents', upTo });
    }, 1300);
    return () => clearTimeout(t);
  }, [state.events]);

  const run = state.run;
  const inRun = view === 'run' && run;

  let body;
  if (!inRun) {
    body = <MenuView state={state} dispatch={dispatch} onHelp={() => setHelp(true)} onContinue={() => setView('run')} />;
  } else {
    switch (run.screen) {
      case 'combat':
        body = <CombatView run={run} dispatch={dispatch} hitKey={hitKey} />;
        break;
      case 'reward':
        body = <RewardView run={run} dispatch={dispatch} />;
        break;
      case 'shop':
        body = <ShopView run={run} dispatch={dispatch} />;
        break;
      case 'pack':
        body = <PackView run={run} dispatch={dispatch} />;
        break;
      case 'bossCleared':
        body = <BossClearedView run={run} dispatch={dispatch} />;
        break;
      default:
        body = <SummaryView run={run} dispatch={(a) => { dispatch(a); if (a.type === 'toMenu') setView('menu'); }} />;
    }
  }

  const c = run?.combat;
  return (
    <div className="bg-felt flex h-full justify-center overflow-hidden">
      <div
        className={`relative flex h-full w-full max-w-md flex-col ${shake}`}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget) setShake(''); }}
      >
        {inRun && run.screen !== 'gameover' && run.screen !== 'victory' && (
          <header className="flex flex-col gap-1.5 px-3 pb-2 pt-3">
            <div className="flex items-center gap-2">
              <button className="rounded-lg bg-white/10 px-2 py-1 text-sm" onClick={() => setView('menu')} aria-label="Menu">☰</button>
              <span className="text-lg">{ARCHETYPES[run.archetype].icon}</span>
              <div className="flex-1">
                <Bar value={run.hp} max={run.maxHp} color="bg-gradient-to-r from-emerald-700 to-emerald-400" label={`❤ ${Math.max(0, run.hp)}/${run.maxHp}`} />
              </div>
              <span className="text-sm font-black text-amber-300">🪙{run.gold}</span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-zinc-300">
              <span>
                Floor {run.floor}/{TOTAL_FLOORS}
                {run.ascension > 0 && <span className="ml-1 text-rose-300">A{run.ascension}</span>}
              </span>
              {c && (
                <span className="flex gap-2">
                  {c.playerBlock > 0 && <span className="text-sky-300">🛡️ {c.playerBlock}</span>}
                  {c.playerPoison > 0 && <span className="text-lime-300">☠️ {c.playerPoison}</span>}
                  {c.playerWeak > 0 && <span className="text-purple-300">💫 Weak {c.playerWeak}</span>}
                </span>
              )}
              <RelicRow relics={run.relics} onInfo={setRelicInfo} />
            </div>
          </header>
        )}
        <main className="min-h-0 flex-1">{body}</main>

        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {popups.map((p, i) => (
            <div
              key={p.id}
              className={`popup font-black drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] ${TONE[p.tone ?? 'info']} ${p.big ? 'text-3xl' : 'text-xl'}`}
              style={{ top: `calc(${TOP[p.target ?? 'center']} + ${(i % 4) * 26}px)` }}
            >
              {p.text}
            </div>
          ))}
        </div>
        {flash > 0 && <div key={flash} className="hurt-flash pointer-events-none absolute inset-0 z-20 bg-red-600" />}
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {relicInfo && (
        <Modal onClose={() => setRelicInfo(null)}>
          <div className="text-center">
            <div className="text-5xl">{RELICS[relicInfo].icon}</div>
            <div className="mt-2 text-xl font-black text-amber-300">{RELICS[relicInfo].name}</div>
            <p className="text-sm text-zinc-300">{RELICS[relicInfo].desc}</p>
            <button className="btn-ghost mt-3 w-full" onClick={() => setRelicInfo(null)}>Close</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
