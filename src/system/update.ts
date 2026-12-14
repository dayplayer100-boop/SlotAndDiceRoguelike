/** In-App-Update-Prüfung gegen die GitHub-Releases (Tag `apk-build-<Nr>`). */
declare const __APP_BUILD__: number;
export const APP_BUILD: number = typeof __APP_BUILD__ === 'number' ? __APP_BUILD__ : 0;
export const REPO = 'dayplayer100-boop/SlotAndDiceRoguelike';
const API = `https://api.github.com/repos/${REPO}/releases?per_page=10`;
const KEY = 'reelrogue.settings';

export interface Release {
  build: number;
  name: string;
  notes: string;
  date: string;
  pageUrl: string;
  apkUrl: string | null;
}

export type UpdateStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'new'; release: Release }
  | { kind: 'current'; release: Release | null }
  | { kind: 'error'; message: string };

export interface Settings {
  autoCheck: boolean;
  lastChecked: number;
  dismissedBuild: number;
  lastRunBuild: number;
}

const DEFAULTS: Settings = { autoCheck: true, lastChecked: 0, dismissedBuild: 0, lastRunBuild: 0 };

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* Speicher nicht verfügbar */
  }
}

interface GhAsset { name: string; browser_download_url: string }
interface GhRelease { tag_name: string; name: string | null; body: string | null; published_at: string | null; html_url: string; draft: boolean; assets?: GhAsset[] }

/** Neuesten APK-Build aus der Release-Liste ermitteln (rein, testbar). */
export function latestRelease(list: GhRelease[]): Release | null {
  let best: Release | null = null;
  for (const r of list) {
    const m = /^apk-build-(\d+)$/.exec(r.tag_name);
    if (!m || r.draft) continue;
    const build = Number(m[1]);
    if (best && build <= best.build) continue;
    const apk = r.assets?.find((a) => a.name.endsWith('.apk'));
    best = {
      build,
      name: r.name ?? r.tag_name,
      notes: (r.body ?? '').split('\n').filter((l) => !/^(Co-Authored-By|Claude-Session):/i.test(l.trim())).join('\n').trim(),
      date: r.published_at ?? '',
      pageUrl: r.html_url,
      apkUrl: apk ? apk.browser_download_url : null,
    };
  }
  return best;
}

export function compare(latest: Release | null, current = APP_BUILD): UpdateStatus {
  if (latest && latest.build > current) return { kind: 'new', release: latest };
  return { kind: 'current', release: latest };
}

export async function checkForUpdate(): Promise<UpdateStatus> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' }, signal: ctrl.signal });
    clearTimeout(t);
    if (res.status === 404) return { kind: 'error', message: 'Releases nicht erreichbar (Repository privat?).' };
    if (!res.ok) return { kind: 'error', message: `Server antwortet mit ${res.status}.` };
    const status = compare(latestRelease((await res.json()) as GhRelease[]));
    const s = loadSettings();
    saveSettings({ ...s, lastChecked: Date.now() });
    return status;
  } catch {
    return { kind: 'error', message: 'Keine Verbindung.' };
  }
}

export function openExternal(url: string) {
  window.open(url, '_blank', 'noopener');
}
