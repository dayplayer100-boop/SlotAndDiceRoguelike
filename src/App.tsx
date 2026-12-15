import { useEffect, useReducer, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Glyph } from './art/icons';
import { MACHINES } from './game/data';
import { deserialize, initialState, isBoss, reduce, SAVE_KEY, serialize } from './game/engine';
import { isMuted, setMuted, sfx } from './game/sfx';
import { isMusicOn, musicVolume, playMusic, setAppVisible, setMusicOn, setMusicVolume, type TrackId } from './game/music';
import type { FxEvent, GameState } from './game/types';
import { RelicIcon } from './components/common';
import { closeInfo, InfoLayer } from './components/Info';
import { fx, levelTitle, PlayView } from './components/Play';
import { BagModal, PackView, ShopView } from './components/Shop';
import { HelpModal, MenuView, VictoryView } from './components/Menu';
import { SettingsModal, UpdateModal } from './components/Settings';
import { APP_BUILD, checkForUpdate, loadSettings, saveSettings, type Settings, type UpdateStatus } from './system/update';

function load(): GameState {
  try {
    return deserialize(localStorage.getItem(SAVE_KEY)) ?? initialState();
  } catch {
    return initialState();
  }
}

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, load);
  const [view, setView] = useState<'menu' | 'run'>(() => (state.run && !state.run.summary ? 'run' : 'menu'));
  const [help, setHelp] = useState(false);
  const [bag, setBag] = useState(false);
  const [shake, setShake] = useState<'' | 'shake' | 'shake-big'>('');
  const [popups, setPopups] = useState<FxEvent[]>([]);
  const [muted, setMutedState] = useState(isMuted());
  const seen = useRef(state.eventSeq);
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [upd, setUpd] = useState<UpdateStatus>({ kind: 'idle' });
  const [updPrompt, setUpdPrompt] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [musicOn, setMusicOnState] = useState(isMusicOn());
  const [musicVol, setMusicVolState] = useState(musicVolume());
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const setSettings = (s: Settings) => { saveSettings(s); setSettingsState(s); };
  const runCheck = async (prompt: boolean) => {
    setUpd({ kind: 'checking' });
    const r = await checkForUpdate();
    setUpd(r);
    setSettingsState(loadSettings());
    if (prompt && r.kind === 'new' && r.release.build > loadSettings().dismissedBuild) setUpdPrompt(true);
  };

  // nach einem Update einmalig Hinweis zeigen; beim Start automatisch nach Updates suchen
  useEffect(() => {
    const s = loadSettings();
    if (APP_BUILD > 0 && s.lastRunBuild > 0 && s.lastRunBuild < APP_BUILD) {
      setToast(`Aktualisiert auf Build ${APP_BUILD} ✓`);
      setTimeout(() => setToast(null), 4000);
    }
    if (APP_BUILD > 0 && s.lastRunBuild !== APP_BUILD) saveSettings({ ...s, lastRunBuild: APP_BUILD });
    if (s.autoCheck && APP_BUILD > 0) void runCheck(true);
  }, []);

  // Musik nach Bildschirm (startet erst nach der ersten Berührung – Autoplay-Regeln)
  const track: TrackId = (() => {
    const r = state.run;
    if (view === 'menu' || !r || r.summary) return 'menu';
    if (r.screen === 'play') return isBoss(r.level) ? 'boss' : 'battle';
    return 'lounge';
  })();
  useEffect(() => {
    if (audioUnlocked) playMusic(track);
  }, [track, audioUnlocked, musicOn]);
  useEffect(() => {
    const unlock = () => setAudioUnlocked(true);
    window.addEventListener('pointerdown', unlock, { once: true });
    const vis = () => setAppVisible(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  // Android-Zurücktaste: oberstes Fenster schließen, sonst Lauf → Menü, im Menü App minimieren
  const backRef = useRef<() => void>(() => {});
  backRef.current = () => {
    if (closeInfo()) return;
    if (showSettings) return setShowSettings(false);
    if (updPrompt && upd.kind === 'new') return setUpdPrompt(false);
    if (help) return setHelp(false);
    if (bag) return setBag(false);
    if (state.run?.pending && view === 'run') return dispatch({ type: 'cancelPending' });
    if (view === 'run') return setView('menu');
    void CapApp.minimizeApp().catch(() => {});
  };
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => backRef.current());
    return () => { void h.then((x) => x.remove()).catch(() => {}); };
  }, []);

  // nach jeder Aktion speichern
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, serialize(state));
    } catch {
      /* Speicher nicht verfügbar */
    }
  }, [state]);

  // Effekte – warten auf das Ende der Wertungs-Animation
  useEffect(() => {
    const fresh = state.events.filter((e) => e.id > seen.current);
    if (fresh.length === 0) return;
    seen.current = Math.max(...fresh.map((e) => e.id));
    const upTo = seen.current;
    const wait = Math.max(0, fx.holdUntil - Date.now());
    const t1 = setTimeout(() => {
      for (const e of fresh) {
        if (e.kind === 'shake') {
          setShake('');
          requestAnimationFrame(() => setShake(e.big ? 'shake-big' : 'shake'));
          navigator.vibrate?.(e.big ? 80 : 30);
        }
        if (e.kind === 'sound' && e.sound) sfx[e.sound]();
      }
      const pops = fresh.filter((e) => e.kind === 'popup');
      if (pops.length) setPopups((p) => [...p, ...pops].slice(-4));
    }, ['buy', 'coin'].includes(fresh[0].sound ?? '') ? 0 : wait);
    const t2 = setTimeout(() => {
      setPopups((p) => p.filter((e) => e.id > upTo));
      dispatch({ type: 'clearEvents', upTo });
    }, wait + 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [state.events]);

  const run = state.run;
  const inRun = view === 'run' && run;
  const toMenu = () => setView('menu');

  let body;
  if (!inRun) {
    body = <MenuView state={state} dispatch={dispatch} onHelp={() => setHelp(true)} onSettings={() => setShowSettings(true)} updateBadge={upd.kind === 'new'} onContinue={() => setView('run')} />;
  } else if (run.screen === 'shop') {
    body = <ShopView run={run} dispatch={dispatch} />;
  } else if (run.screen === 'pack') {
    body = <PackView run={run} dispatch={dispatch} />;
  } else if (run.screen === 'victory') {
    body = <VictoryView run={run} dispatch={dispatch} onMenu={toMenu} />;
  } else if (run.play) {
    body = <PlayView key={run.level} run={run} dispatch={dispatch} onMenu={toMenu} />;
  }

  return (
    <div className="bg-lcd scan flex h-full justify-center overflow-hidden">
      <div
        className={`relative flex h-full w-full max-w-[1100px] flex-col ${shake}`}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget) setShake(''); }}
      >
        {inRun && (
          <header className="flex items-center gap-2.5 px-3 pt-2 pb-1.5">
            <button className="px-btn btn-dark px-2.5 py-1.5" onClick={toMenu} aria-label="Zurück zum Menü">◀ Menü</button>
            <span className="text-[12px] font-extrabold text-gbx">{MACHINES[run.machine].name}</span>
            <span className="text-[11px] font-semibold text-gb2">
              {levelTitle(run)}{run.ascension > 0 && <span className="ml-1 text-gbx">· Stufe {run.ascension}</span>}
            </span>
            <div className="scroll-thin ml-auto flex max-w-[44%] gap-1 overflow-x-auto py-0.5">
              {run.relics.map((r) => <RelicIcon key={r} id={r} size={16} />)}
            </div>
            <button className="px-btn btn-dark px-2.5 py-1.5" onClick={() => { setMuted(!muted); setMutedState(!muted); }} aria-label="Ton">{muted ? '♪✕' : '♪'}</button>
            <button className="px-btn btn-dark inv flex items-center gap-1 px-2.5 py-1" onClick={() => setBag(true)}><Glyph name="bag" size={16} />Tasche</button>
            <button className="px-btn btn-dark inv relative px-2 py-1" onClick={() => setShowSettings(true)} aria-label="Einstellungen">
              <Glyph name="gear" size={18} />{upd.kind === 'new' && <span className="blink absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-gbx" />}
            </button>
          </header>
        )}
        <main className="min-h-0 flex-1">{body}</main>
        <div className="pointer-events-none absolute inset-x-0 top-[38%] z-40 flex flex-col items-center gap-2">
          {popups.map((p) => (
            <span key={p.id} className="pop rounded-xl bg-gbx px-4 py-1.5 text-[18px] font-black text-gb0 shadow-[0_0_30px_#d9f08a]">{p.text}</span>
          ))}
        </div>
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {showSettings && (
        <SettingsModal
          status={upd} settings={settings} muted={muted}
          musicOn={musicOn} musicVol={musicVol}
          onToggleMusic={() => { setMusicOn(!musicOn); setMusicOnState(!musicOn); }}
          onMusicVol={(v) => { setMusicVolume(v); setMusicVolState(v); }}
          onCheck={() => void runCheck(false)}
          onToggleAuto={() => setSettings({ ...settings, autoCheck: !settings.autoCheck })}
          onToggleMute={() => { setMuted(!muted); setMutedState(!muted); }}
          onClose={() => setShowSettings(false)}
        />
      )}
      {updPrompt && upd.kind === 'new' && !showSettings && (
        <UpdateModal release={upd.release} onLater={() => { setSettings({ ...loadSettings(), dismissedBuild: upd.release.build }); setUpdPrompt(false); }} />
      )}
      {toast && <div className="card-in fixed left-1/2 top-3 z-[60] -translate-x-1/2 rounded-xl bg-gbx px-4 py-2 text-[12px] font-extrabold text-gb0">{toast}</div>}
      {bag && run && <BagModal run={run} onClose={() => setBag(false)} />}
      <InfoLayer />
      <div className="rotate-guard bg-lcd fixed inset-0 z-[70] flex-col items-center justify-center gap-4 p-8 text-center">
        <span className="inv blink"><Glyph name="reel" size={56} /></span>
        <span className="text-[15px] font-extrabold text-gbx">Gerät drehen</span>
        <span className="text-[12px] text-gb2">Reel Rogue wird im Querformat gespielt.</span>
      </div>
    </div>
  );
}
