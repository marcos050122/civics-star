import localforage from 'localforage';
import { QUESTIONS, type Question } from '../data/questions';
import { OFFICIALS, STATES, currentHolders, type Holder, type Officials, type StateInfo } from '../data/officials';
import { Store } from './store';

// Contenido del examen: el que viene dentro de la app y, si hay, uno más nuevo
// descargado con "Buscar actualizaciones". El progreso NUNCA se toca al
// actualizar: va aparte y se identifica por el número de pregunta.

export interface Content {
  schema: 1;
  /** sube con cada publicación; solo se acepta una mayor que la actual */
  version: number;
  updated: string;
  officials: Officials;
  states: Record<string, StateInfo>;
  questions: Question[];
  /** aviso para mostrar tras actualizar */
  notes?: { es: string; en: string };
}

/** Versión del contenido que viaja dentro de la app. Súbela al cambiar preguntas u officials.ts. */
export const BUNDLED_VERSION = 1;

export const BUNDLED: Content = {
  schema: 1,
  version: BUNDLED_VERSION,
  updated: '2026-12-18',
  officials: OFFICIALS,
  states: STATES,
  questions: QUESTIONS,
};

/** El archivo de respuestas publicado en GitHub: se actualiza con cada subida a main. */
export const GITHUB_CONTENT_URL = 'https://raw.githubusercontent.com/marcos050122/civics-star/main/public/content/latest.json';

/**
 * Dónde buscar contenido nuevo, en orden: la dirección fijada al compilar (si
 * hay), GitHub, y la copia local (cuando la app corre como página web).
 */
export const UPDATE_URLS: string[] = [import.meta.env.VITE_UPDATE_URL, GITHUB_CONTENT_URL, 'content/latest.json'].filter(
  (u): u is string => typeof u === 'string' && u.length > 0,
);

const KEY = 'content-override';
let active: Content = BUNDLED;
let byN = new Map(active.questions.map((q) => [q.n, q]));

function setActive(c: Content) {
  active = c;
  byN = new Map(c.questions.map((q) => [q.n, q]));
}

/** Revisa que un contenido descargado sea usable antes de aceptarlo. */
export function validateContent(c: unknown): c is Content {
  if (!c || typeof c !== 'object') return false;
  const x = c as Content;
  if (x.schema !== 1 || typeof x.version !== 'number' || !Array.isArray(x.questions)) return false;
  if (x.questions.length < 100) return false;
  const ns = new Set<number>();
  for (const q of x.questions) {
    if (typeof q.n !== 'number' || typeof q.q !== 'string' || !Array.isArray(q.a) || !Array.isArray(q.aEs)) return false;
    if (!q.dyn && (!q.a.length || q.a.length !== q.aEs.length)) return false;
    ns.add(q.n);
  }
  if (ns.size !== x.questions.length) return false;
  const o = x.officials;
  if (!o || !['president', 'vp', 'speaker', 'chief'].every((k) => Array.isArray((o as never)[k]))) return false;
  return !!x.states && typeof x.states === 'object';
}

export const ContentStore = {
  async load(): Promise<void> {
    try {
      const saved = await localforage.getItem<Content>(KEY);
      if (saved && validateContent(saved) && saved.version > BUNDLED_VERSION) setActive(saved);
    } catch (e) {
      console.warn('Contenido guardado no válido; uso el de la app', e);
    }
  },

  get(): Content {
    return active;
  },

  question(n: number): Question | undefined {
    return byN.get(n);
  },

  /**
   * Busca contenido nuevo. Devuelve 'updated' (y lo aplica), 'current' (ya
   * está al día) u 'offline' (no se pudo consultar).
   */
  async checkForUpdates(): Promise<{ status: 'updated' | 'current' | 'offline'; content: Content }> {
    let reached = false;
    for (const url of UPDATE_URLS) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) continue;
        const data: unknown = await res.json();
        reached = true;
        if (!validateContent(data)) continue;
        if (data.version > active.version) {
          await localforage.setItem(KEY, data);
          setActive(data);
          Store.get().lastContentVersion = data.version;
          Store.save();
          return { status: 'updated', content: data };
        }
      } catch {
        /* sin internet o dirección caída: probar la siguiente */
      }
    }
    Store.get().lastUpdateCheck = new Date().toISOString();
    Store.save();
    return { status: reached ? 'current' : 'offline', content: active };
  },

  /** Volver al contenido de fábrica (por si una actualización saliera mal). */
  async resetToBundled(): Promise<void> {
    await localforage.removeItem(KEY);
    setActive(BUNDLED);
  },
};

// ───────────── Respuestas de las preguntas que dependen de cargos ─────────────

export interface ResolvedAnswers {
  a: string[];
  aEs: string[];
  /** aviso a mostrar (dato por confirmar o por configurar) */
  note?: { es: string; en: string };
  /** falta un dato del usuario (su representante) */
  needsSetup?: boolean;
  /** nombres incorrectos para las opciones */
  wrong: string[];
  /** lo que se muestra como respuesta (sin las variantes de apellido) */
  display?: string[];
}

const names = (hs: Holder[]) => hs.flatMap((h) => [h.name, ...(h.alt ?? [])]);

function fromHolders(hs: Holder[], decoys: string[]): ResolvedAnswers {
  const verify = hs.find((h) => h.verify);
  const accepted = names(hs);
  return {
    a: accepted,
    aEs: accepted,
    wrong: decoys.filter((d) => !accepted.includes(d)),
    display: hs.map((h) => h.name),
    note: verify ? { es: verify.verify!, en: verify.verifyEn ?? verify.verify! } : undefined,
  };
}

/** Las respuestas de una pregunta hoy (las de cargos se calculan; las demás, tal cual). */
export function answersFor(q: Question): ResolvedAnswers {
  if (!q.dyn) return { a: q.a, aEs: q.aEs, wrong: q.wrong ?? [] };
  const c = active;
  const s = Store.get().settings;
  const st = c.states[s.state] ?? c.states.FL;
  const custom = s.state === 'custom';
  const decoys = c.officials.decoys;
  const holders = (list: Holder[]) => currentHolders(list);
  switch (q.dyn) {
    case 'president':
      return fromHolders(holders(c.officials.president), decoys);
    case 'vp':
      return fromHolders(holders(c.officials.vp), decoys);
    case 'speaker':
      return fromHolders(holders(c.officials.speaker), decoys);
    case 'chief':
      return fromHolders(holders(c.officials.chief), decoys);
    case 'senator':
      if (custom) return customAnswer(s.custom.senators, decoys);
      return fromHolders(holders(st.senators), decoys);
    case 'governor':
      if (custom) return customAnswer(s.custom.governor, decoys);
      return fromHolders(holders(st.governor), decoys);
    case 'capital':
      if (custom) return customAnswer(s.custom.capital, ['Miami', 'Los Angeles', 'New York City', 'Chicago']);
      return { a: [st.capital], aEs: [st.capital], wrong: st.wrongCapitals, display: [st.capital] };
    case 'rep':
      return customAnswer(s.rep, decoys, true);
  }
}

function customAnswer(value: string, decoys: string[], isRep = false): ResolvedAnswers {
  const list = value
    .split(/[,;]/)
    .map((v) => v.trim())
    .filter(Boolean);
  if (!list.length)
    return {
      a: [],
      aEs: [],
      wrong: decoys,
      needsSetup: true,
      note: isRep
        ? { es: 'Escribe el nombre de tu representante en Ajustes (búscalo con tu código postal en house.gov).', en: 'Enter your representative in Settings (find it by ZIP code at house.gov).' }
        : { es: 'Escribe esta respuesta en Ajustes → Mi estado.', en: 'Enter this answer in Settings → My state.' },
    };
  // el apellido solo también vale
  const withLast = list.flatMap((n) => {
    const last = n.split(' ').pop()!;
    return last !== n ? [n, last] : [n];
  });
  return { a: withLast, aEs: withLast, wrong: decoys, display: list };
}

/** La respuesta "principal" a mostrar (la primera aceptada). */
export function mainAnswer(q: Question): string {
  const r = answersFor(q);
  return r.display?.[0] ?? r.a[0] ?? '—';
}
