import { useState } from 'react';
import { Modal, Title } from './common';
import { canUpdateInApp, installUpdate } from '../system/updater';
import { currentTrack } from '../game/music';
import { APP_BUILD, openExternal, type Release, type Settings, type UpdateStatus } from '../system/update';

function fmtDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
}

function ReleaseBox({ r }: { r: Release }) {
  return (
    <div className="bg-ink px-3 py-2 text-[10px] leading-snug" style={{ boxShadow: '0 0 0 2px #140c1c' }}>
      <div className="font-pixel text-[8px] text-gold">BUILD {r.build}{r.date ? ` · ${fmtDate(r.date)}` : ''}</div>
      {r.notes && <p className="mt-1 max-h-24 overflow-y-auto whitespace-pre-line text-white/70">{r.notes}</p>}
    </div>
  );
}

/** „Jetzt aktualisieren“: in der Android-App direkt laden + installieren, sonst Download-Link öffnen. */
function UpdateButton({ release }: { release: Release }) {
  const [st, setSt] = useState<{ kind: 'idle' | 'loading' | 'permission' | 'started' | 'error'; pct?: number; msg?: string }>({ kind: 'idle' });
  const url = release.apkUrl;
  if (!canUpdateInApp() || !url) {
    return <button className="px-btn glow flex-1" onClick={() => openExternal(url ?? release.pageUrl)}>HERUNTERLADEN</button>;
  }
  const go = async () => {
    setSt({ kind: 'loading', pct: 0 });
    try {
      const r = await installUpdate(url, (pct) => setSt({ kind: 'loading', pct }));
      setSt({ kind: r });
    } catch (e) {
      setSt({ kind: 'error', msg: e instanceof Error ? e.message : String(e) });
    }
  };
  return (
    <div className="flex flex-1 flex-col gap-1.5">
      <button className="px-btn glow" disabled={st.kind === 'loading'} onClick={() => void go()}>
        {st.kind === 'loading' ? `LADE… ${st.pct !== undefined && st.pct >= 0 ? `${st.pct}%` : ''}` : st.kind === 'started' ? 'INSTALLER OFFEN – ERNEUT?' : 'JETZT AKTUALISIEREN'}
      </button>
      {st.kind === 'loading' && st.pct !== undefined && st.pct >= 0 && (
        <div className="h-[3px] bg-ink"><div className="h-full bg-cyan" style={{ width: `${st.pct}%` }} /></div>
      )}
      {st.kind === 'permission' && <span className="text-[10px] text-gold">Erlaube „Apps aus dieser Quelle“ für Reel Rogue, komm zurück und tippe erneut.</span>}
      {st.kind === 'started' && <span className="text-[10px] text-white/60">Im Android-Fenster „Aktualisieren“ tippen. Dein Spielstand bleibt erhalten.</span>}
      {st.kind === 'error' && <span className="text-[10px] text-blood">✗ {st.msg}</span>}
    </div>
  );
}

export function UpdateModal({ release, onLater }: { release: Release; onLater: () => void }) {
  return (
    <Modal onClose={onLater}>
      <div className="flex flex-col gap-3">
        <Title className="text-[13px]">UPDATE VERFÜGBAR!</Title>
        <span className="text-[11px] text-white/70">Installiert: Build {APP_BUILD || 'dev'} → Neu: Build {release.build}</span>
        <ReleaseBox r={release} />
        <div className="flex gap-2">
          <button className="px-btn btn-dark flex-1" onClick={onLater}>SPÄTER</button>
          <UpdateButton release={release} />
        </div>
      </div>
    </Modal>
  );
}

const VOLS: [string, number][] = [['LEISE', 0.25], ['MITTEL', 0.5], ['LAUT', 0.85]];

export function SettingsModal({ status, settings, muted, musicOn, musicVol, onCheck, onToggleAuto, onToggleMute, onToggleMusic, onMusicVol, onClose }: {
  status: UpdateStatus; settings: Settings; muted: boolean; musicOn: boolean; musicVol: number;
  onCheck: () => void; onToggleAuto: () => void; onToggleMute: () => void; onToggleMusic: () => void; onMusicVol: (v: number) => void; onClose: () => void;
}) {
  const playing = currentTrack();
  return (
    <Modal onClose={onClose} wide>
      <Title className="mb-3 text-[13px]">EINSTELLUNGEN</Title>
      <div className="grid grid-cols-2 gap-4 text-[11px]">
        <div className="flex flex-col gap-2">
          <span className="font-pixel text-[9px] text-cyan">VERSION</span>
          <span className="text-white/80">Installiert: Build {APP_BUILD || 'dev (lokal)'}</span>
          <span className="text-white/55">Zuletzt geprüft: {settings.lastChecked ? fmtDate(new Date(settings.lastChecked).toISOString()) : 'noch nie'}</span>
          <button className="px-btn btn-violet" disabled={status.kind === 'checking'} onClick={onCheck}>
            {status.kind === 'checking' ? 'PRÜFE…' : 'NACH UPDATES SUCHEN'}
          </button>
          {status.kind === 'new' && (
            <>
              <span className="font-pixel text-[9px] text-gold blink">NEUES UPDATE: BUILD {status.release.build}</span>
              <ReleaseBox r={status.release} />
              <UpdateButton release={status.release} />
            </>
          )}
          {status.kind === 'current' && <span className="text-[#63c74d]">✓ Du hast die neueste Version.</span>}
          {status.kind === 'current' && status.release && <ReleaseBox r={status.release} />}
          {status.kind === 'error' && <span className="text-blood">✗ {status.message}</span>}
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-pixel text-[9px] text-cyan">OPTIONEN</span>
          <button className="px-btn btn-dark" onClick={onToggleAuto}>AUTO-UPDATE-CHECK: {settings.autoCheck ? 'AN' : 'AUS'}</button>
          <button className="px-btn btn-dark" onClick={onToggleMute}>SOUNDEFFEKTE: {muted ? 'AUS' : 'AN'}</button>
          <button className="px-btn btn-dark" onClick={onToggleMusic}>MUSIK: {musicOn ? 'AN' : 'AUS'}</button>
          <div className="flex gap-1.5">
            {VOLS.map(([label, v]) => (
              <button key={label} className={`px-btn flex-1 px-1 text-[8px] ${Math.abs(musicVol - v) < 0.01 ? 'btn-violet' : 'btn-dark'}`} disabled={!musicOn} onClick={() => onMusicVol(v)}>{label}</button>
            ))}
          </div>
          {musicOn && playing && <span className="text-[10px] text-white/55">♪ Läuft: „{playing}“</span>}
          <span className="text-[10px] text-white/45">Beim Start wird automatisch nach neuen Versionen gesucht und eine Nachricht angezeigt.</span>
        </div>
      </div>
      <button className="px-btn btn-dark mt-4 w-full" onClick={onClose}>SCHLIESSEN</button>
    </Modal>
  );
}
