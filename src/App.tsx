import { useEffect, useReducer, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Sprite } from './art/Sprite';
import { ARCHETYPES, RELICS } from './game/data';
import { deserialize, initialState, reduce, SAVE_KEY, serialize, stageName } from './game/engine';
import { fmt, fmtMult } from './game/format';
import { isMuted, setMuted, sfx } from './game/sfx';
import { isMusicOn, musicVolume, playMusic, setAppVisible, setMusicOn, setMusicVolume, type TrackId } from './game/music';
import type { FxEvent, GameState } from './game/types';
import { Bar, Modal, RelicIcon } from './components/common';
import { CombatView } from './components/Combat';
import { LevelUpModal, LicenseModal } from './components/Progression';
import { SettingsModal, UpdateModal } from './components/Settings';
import { APP_BUILD, checkForUpdate, loadSettings, saveSettings, type Settings, type UpdateStatus } from './system/update';
import {
  BagModal, BossClearedView, CrossroadsView, ForgeView, HelpModal, MenuView, PackView, PathView, RewardView, ShopView, SummaryView,
} from './components/Screens';

function load(): GameState {
  try {
    return deserialize(localStorage.getItem(SAVE_KEY)) ?? initialState();
  } catch {
    return initialState();
  }
}

const TONE: Record<NonNullable<FxEvent['tone']>, string> = {
  dmg: '#ff5964',
  block: '#2ce8f5',
  gold: '#fee761',
  poison: '#b6f05a',
  crit: '#ffffff',
  hurt: '#e43b44',
  heal: '#63c74d',
  info: '#f4f4f4',
  mult: '#d27bff',
};
const POS: Record<NonNullable<FxEvent['target']>, { x: string; y: string }> = {
  player: { x: '17%', y: '30%' },
  center: { x: '50%', y: '26%' },
  enemy: { x: '83%', y: '34%' },
};

interface Burst {
  id: number;
  delay: number;
  x: string;
  y: string;
  parts: { dx: number; dy: number; c: string }[];
}

export default function App() {
  const [state, dispatch] = useReducer(reduce, undefined, load);
  const [view, setView] = useState<'menu' | 'run'>(() => (state.run && !state.run.summary ? 'run' : 'menu'));
  const [help, setHelp] = useState(false);
  const [license, setLicense] = useState(false);
  const [bag, setBag] = useState(false);
  const [relicInfo, setRelicInfo] = useState<string | null>(null);
  const [shake, setShake] = useState<'' | 'shake' | 'shake-big'>('');
  const [flash, setFlash] = useState(0);
  const [hitKey, setHitKey] = useState(0);
  const [popups, setPopups] = useState<FxEvent[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [ringFx, setRingFx] = useState<FxEvent[]>([]);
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
      setToast(`AKTUALISIERT AUF BUILD ${APP_BUILD} ✓`);
      setTimeout(() => setToast(null), 4000);
    }
    if (APP_BUILD > 0 && s.lastRunBuild !== APP_BUILD) saveSettings({ ...s, lastRunBuild: APP_BUILD });
    if (s.autoCheck && APP_BUILD > 0) void runCheck(true);
  }, []);

  // Musik: Track nach Bildschirm wählen (startet erst nach der ersten Berührung – Autoplay-Regeln)
  const track: TrackId = (() => {
    const r = state.run;
    if (view === 'menu' || !r || r.summary) return 'menu';
    if (r.screen === 'combat' && r.combat) return r.combat.enemy.kind === 'normal' ? 'battle' : 'boss';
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
    if (relicInfo) return setRelicInfo(null);
    if (showSettings) return setShowSettings(false);
    if (updPrompt && upd.kind === 'new') return setUpdPrompt(false);
    if (help) return setHelp(false);
    if (license) return setLicense(false);
    if (bag) return setBag(false);
    if (state.run?.pending && view === 'run') return dispatch({ type: 'cancelPending' });
    if (state.run?.combat?.pendingTarget && view === 'run') return dispatch({ type: 'targetSkill', index: -1 });
    if (view === 'run') return setView('menu');
    void CapApp.minimizeApp().catch(() => {});
  };
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => backRef.current());
    return () => { void h.then((x) => x.remove()).catch(() => {}); };
  }, []);

  // auto-save every action
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, serialize(state));
    } catch {
      /* storage unavailable */
    }
  }, [state]);

  useEffect(() => {
    const fresh = state.events.filter((e) => e.id > seen.current);
    if (fresh.length === 0) return;
    seen.current = Math.max(...fresh.map((e) => e.id));
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, fn: () => void) => (ms > 0 ? timers.push(setTimeout(fn, ms)) : fn());
    const shakes = fresh.filter((e) => e.kind === 'shake');
    if (shakes.length) {
      const big = shakes.some((e) => e.big);
      later(Math.max(...shakes.map((e) => e.delay ?? 0)), () => {
        setShake('');
        requestAnimationFrame(() => setShake(big ? 'shake-big' : 'shake'));
        navigator.vibrate?.(big ? 90 : 35);
      });
    }
    if (fresh.some((e) => e.kind === 'flash')) {
      setFlash((n) => n + 1);
      sfx.hurt();
    }
    const rings = fresh.filter((e) => e.kind === 'ring');
    rings.forEach((e, k) => sfx.ring(k, e.delay ?? 0));
    if (rings.length) setRingFx((r) => [...r, ...rings].slice(-16));
    const pops = fresh.filter((e) => e.kind === 'popup');
    const hit = pops.find((e) => e.target === 'enemy' && e.tone === 'dmg');
    if (hit) later(hit.delay ?? 0, () => setHitKey((n) => n + 1));
    if (hit) sfx.hit(!!hit.big, hit.delay ?? 0);
    if (pops.some((e) => e.tone === 'crit' && e.big)) sfx.crit();
    if (pops.some((e) => e.tone === 'gold')) sfx.coin();
    // chunky pixel particles for hits, crits and big popups
    const newBursts: Burst[] = pops
      .filter((e) => e.big || (e.target === 'enemy' && e.tone === 'dmg'))
      .slice(0, 4)
      .map((e) => {
        const pos = POS[e.target ?? 'center'];
        const col = TONE[e.tone ?? 'info'];
        const n = e.big ? 18 : 10;
        return {
          id: e.id,
          delay: e.delay ?? 0,
          x: pos.x,
          y: `calc(${pos.y} + 20px)`,
          parts: Array.from({ length: n }, (_, i) => ({
            dx: Math.cos((i / n) * Math.PI * 2) * (40 + Math.random() * 70),
            dy: Math.sin((i / n) * Math.PI * 2) * (30 + Math.random() * 60) - 20,
            c: i % 3 === 0 ? '#ffffff' : col,
          })),
        };
      });
    setBursts((b) => [...b, ...newBursts].slice(-8));
    setPopups((p) => [...p, ...pops].slice(-12));
    const upTo = seen.current;
    const maxDelay = Math.max(0, ...fresh.map((e) => e.delay ?? 0));
    const t = setTimeout(() => {
      setPopups((p) => p.filter((e) => e.id > upTo));
      setBursts((b) => b.filter((e) => e.id > upTo));
      setRingFx((r) => r.filter((e) => e.id > upTo));
      dispatch({ type: 'clearEvents', upTo });
    }, 1400 + maxDelay);
    return () => {
      clearTimeout(t);
      timers.forEach(clearTimeout);
    };
  }, [state.events]);

  const run = state.run;
  const inRun = view === 'run' && run;

  let body;
  if (!inRun) {
    body = <MenuView state={state} dispatch={dispatch} onHelp={() => setHelp(true)} onLicense={() => setLicense(true)} onSettings={() => setShowSettings(true)} updateBadge={upd.kind === 'new'} onContinue={() => setView('run')} />;
  } else {
    switch (run.screen) {
      case 'combat':
        body = <CombatView run={run} meta={state.meta} dispatch={dispatch} hitKey={hitKey} ringFx={ringFx} />;
        break;
      case 'reward':
        body = <RewardView run={run} dispatch={dispatch} />;
        break;
      case 'crossroads':
        body = <CrossroadsView run={run} dispatch={dispatch} />;
        break;
      case 'shop':
        body = <ShopView run={run} meta={state.meta} dispatch={dispatch} />;
        break;
      case 'forge':
        body = <ForgeView run={run} meta={state.meta} dispatch={dispatch} />;
        break;
      case 'path':
        body = <PathView run={run} dispatch={dispatch} />;
        break;
      case 'pack':
        body = <PackView run={run} meta={state.meta} dispatch={dispatch} />;
        break;
      case 'bossCleared':
        body = <BossClearedView run={run} dispatch={dispatch} />;
        break;
      default:
        body = <SummaryView run={run} dispatch={(a) => { dispatch(a); if (a.type === 'toMenu') setView('menu'); }} />;
    }
  }

  // stack popups per target so simultaneous texts don't overlap
  const stackIdx: Record<string, number> = {};
  return (
    <div className="bg-arcade crt flex h-full justify-center overflow-hidden">
      <div
        className={`relative flex h-full w-full max-w-[1100px] flex-col ${shake}`}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget) setShake(''); }}
      >
        {inRun && !run.summary && (
          <header className="flex items-center gap-3 px-4 pt-2.5 pb-1.5">
            <button className="px-btn btn-dark px-2.5 py-1.5" onClick={() => setView('menu')} aria-label="Zurück zum Menü">◀ MENÜ</button>
            <Sprite name={ARCHETYPES[run.archetype].sprite} size={26} />
            <div className="w-44">
              <Bar value={run.hp} max={run.maxHp} color="#63c74d" label={`LP ${fmt(Math.max(0, run.hp))}/${fmt(run.maxHp)}`} />
            </div>
            <span className="flex items-center gap-1 font-pixel text-[10px] text-gold"><Sprite name="coin" size={16} />{fmt(run.gold)}</span>
            <span className="font-pixel text-[8px] text-white/80">
              E{run.floor} · {stageName(run.floor).toUpperCase()}
              {run.ascension > 0 && <span className="ml-1 text-blood">A{run.ascension}</span>}
            </span>
            {run.permMult > 1 && <span className="font-pixel text-[8px] text-violet">{fmtMult(run.permMult)}</span>}
            {run.blights.length > 0 && <span className="font-pixel text-[8px] text-blood">☠{run.blights.length}</span>}
            <div className="ml-auto flex max-w-[38%] gap-1.5 overflow-x-auto py-1">
              {run.relics.map((r) => <RelicIcon key={r} id={r} size={16} onClick={() => setRelicInfo(r)} />)}
            </div>
            <button className="px-btn btn-dark px-2 py-1.5" onClick={() => { setMuted(!muted); setMutedState(!muted); }} aria-label="Ton">{muted ? '♪̸' : '♪'}</button>
            <button className="px-btn btn-dark px-2.5 py-1.5" onClick={() => setBag(true)}>TASCHE</button>
            <button className="px-btn btn-dark relative px-2 py-1.5" onClick={() => setShowSettings(true)} aria-label="Einstellungen">
              <Sprite name="gear" size={14} />{upd.kind === 'new' && <span className="blink absolute -right-1 -top-1 h-2.5 w-2.5 bg-gold" />}
            </button>
          </header>
        )}
        <main className="min-h-0 flex-1">{body}</main>

        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {bursts.map((b) => (
            <div key={b.id} className="absolute" style={{ left: b.x, top: b.y }}>
              {b.parts.map((p, i) => (
                <span key={i} className="particle" style={{ background: p.c, animationDelay: `${b.delay}ms`, animationFillMode: 'both', ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px` }} />
              ))}
            </div>
          ))}
          {popups.map((p) => {
            const t = p.target ?? 'center';
            const k = (stackIdx[t] = (stackIdx[t] ?? -1) + 1);
            const pos = POS[t];
            return (
              <div
                key={p.id}
                className={`popup text-outline ${p.big ? 'text-[18px]' : 'text-[11px]'}`}
                style={{ left: pos.x, top: `calc(${pos.y} + ${k * (p.big ? 28 : 20)}px)`, color: TONE[p.tone ?? 'info'], animationDelay: `${p.delay ?? 0}ms`, animationFillMode: 'both' }}
              >
                {p.text}
              </div>
            );
          })}
        </div>
        {flash > 0 && <div key={flash} className="hurt-flash pointer-events-none absolute inset-0 z-20 bg-blood" />}
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {license && <LicenseModal meta={state.meta} dispatch={dispatch} onClose={() => setLicense(false)} />}
      {view === 'run' && run?.levelUp && !run.summary && <LevelUpModal run={run} dispatch={dispatch} />}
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
      {toast && <div className="card-in fixed left-1/2 top-3 z-[60] -translate-x-1/2 bg-[#3e8948] px-4 py-2 font-pixel text-[9px] text-white" style={{ boxShadow: '0 0 0 3px #140c1c' }}>{toast}</div>}
      {bag && run && <BagModal run={run} meta={state.meta} dispatch={dispatch} onClose={() => setBag(false)} />}
      {relicInfo && (
        <Modal onClose={() => setRelicInfo(null)}>
          <div className="flex flex-col items-center gap-2 text-center">
            <Sprite name={RELICS[relicInfo].sprite} size={56} />
            <div className="font-pixel text-[11px] text-gold">{RELICS[relicInfo].name.toUpperCase()}</div>
            <p className="text-[11px] text-white/80">{RELICS[relicInfo].desc}</p>
            <button className="px-btn btn-dark mt-2 w-full" onClick={() => setRelicInfo(null)}>SCHLIESSEN</button>
          </div>
        </Modal>
      )}
      <div className="rotate-guard fixed inset-0 z-[70] flex-col items-center justify-center gap-4 bg-night p-8 text-center">
        <Sprite name="arrows" size={56} className="blink" />
        <span className="font-pixel text-[11px] text-gold">GERÄT DREHEN</span>
        <span className="text-[11px] text-white/60">Reel Rogue wird im Querformat gespielt.</span>
      </div>
    </div>
  );
}
