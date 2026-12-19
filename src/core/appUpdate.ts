// Actualización de la APP completa por GitHub Releases (igual que Control Horario):
// GitHub compila la APK firmada al subir una versión nueva; la app la encuentra
// aquí y abre la descarga en el navegador. Como todas van firmadas con la misma
// llave, Android la instala encima sin borrar el progreso.
//
// Solo la versión "github" se actualiza así. La de Play Store la actualiza Google
// (Play no permite que una app se instale versiones por su cuenta).

export const APP_VERSION: string = __APP_VERSION__;
export const CHANNEL: string = import.meta.env.VITE_CHANNEL ?? 'web';
export const REPO = 'marcos050122/civics-star';
export const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;

export const canSelfUpdate = () => CHANNEL === 'github';

export interface Release {
  version: string;
  notes: string;
  apkUrl: string;
  pageUrl: string;
}

/** Compara "1.2.10" con "1.3.0": positivo si a es más nueva. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

let latest: Release | null = null;
/** La última versión encontrada (si es más nueva que la instalada). */
export const pendingRelease = () => (latest && compareVersions(latest.version, APP_VERSION) > 0 ? latest : null);

/** Consulta GitHub. null si no hay internet o no hay versiones publicadas. */
export async function checkAppUpdate(): Promise<Release | null> {
  if (!canSelfUpdate()) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store', signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const r = (await res.json()) as { tag_name: string; body?: string; html_url: string; assets?: { name: string; browser_download_url: string }[] };
    const apk = r.assets?.find((a) => /\.apk$/i.test(a.name));
    latest = { version: r.tag_name.replace(/^v/, ''), notes: r.body ?? '', apkUrl: apk?.browser_download_url ?? r.html_url, pageUrl: r.html_url };
    return latest;
  } catch {
    return null;
  }
}

/** Abre la descarga de la APK en el navegador del teléfono (Capacitor manda los enlaces externos al navegador). */
export function openDownload(url: string): void {
  window.location.href = url;
}
