export const BASE_APP_VERSION = '1.0.0';
const STORAGE_VERSION_KEY = 'dooz_installed_app_version';

export function getInstalledAppVersion(): string {
  try {
    const saved = localStorage.getItem(STORAGE_VERSION_KEY);
    if (saved && /^\d+\.\d+\.\d+$/.test(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return BASE_APP_VERSION;
}

export function setInstalledAppVersion(version: string): void {
  try {
    localStorage.setItem(STORAGE_VERSION_KEY, version);
  } catch {
    // ignore storage errors
  }
}

export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}
