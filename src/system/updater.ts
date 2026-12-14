import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** Natives Plugin (android/.../AppUpdaterPlugin.java): APK laden und Installer öffnen. */
interface AppUpdaterPlugin {
  canInstall(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  downloadAndInstall(o: { url: string }): Promise<void>;
  addListener(event: 'progress', cb: (p: { loaded: number; total: number }) => void): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

export const canUpdateInApp = () => Capacitor.getPlatform() === 'android';

/**
 * Lädt die APK in der App und öffnet den Android-Installer.
 * 'permission': Nutzer muss erst „Unbekannte Apps installieren“ für Reel Rogue erlauben (Einstellungen werden geöffnet).
 */
export async function installUpdate(url: string, onProgress: (pct: number) => void): Promise<'started' | 'permission'> {
  const { allowed } = await AppUpdater.canInstall();
  if (!allowed) {
    await AppUpdater.openInstallSettings();
    return 'permission';
  }
  const h = await AppUpdater.addListener('progress', (p) => onProgress(p.total > 0 ? Math.round((p.loaded / p.total) * 100) : -1));
  try {
    await AppUpdater.downloadAndInstall({ url });
    return 'started';
  } finally {
    await h.remove();
  }
}
