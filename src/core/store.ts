import localforage from 'localforage';

// Todo el progreso vive en el teléfono (IndexedDB), igual que Star Boy: sin
// cuentas ni servidores. Cada campo nuevo debe tener valor por defecto aquí, y
// load() mezcla lo guardado con estos valores, así una actualización de la app
// nunca borra el progreso.

export type Lang = 'es' | 'en';

/** Estado de aprendizaje de una pregunta (repetición espaciada). */
export interface Card {
  /** 0 = aprendiendo … 5 = dominada */
  box: number;
  /** cuándo toca repasarla (ms) */
  due: number;
  seen: number;
  right: number;
  wrong: number;
  /** aciertos seguidos */
  streak: number;
  /** veces que se olvidó: > 0 y racha < 3 → "pregunta difícil" */
  lapses: number;
  last: number;
  /** fallos seguidos en flashcard (al segundo vuelve a opciones) */
  fmiss?: number;
}

export interface HistoryItem {
  at: string;
  kind: 'practice' | 'learn' | 'weak' | 'mock';
  right: number;
  total: number;
  passed?: boolean;
}

export interface Settings {
  lang: Lang;
  /** estudiar solo las 20 preguntas con asterisco (65 años o más y 20 de residente) */
  mode65: boolean;
  /** mostrar la traducción al español de entrada */
  showEs: boolean;
  /** (antiguo) velocidad libre de la voz; ahora manda voiceLevel */
  rate: number;
  /**
   * Cómo habla la voz en inglés:
   * 'a1' muy despacio y por frases cortas (para quien empieza con el inglés),
   * 'clear' despacio y claro, 'natural' a velocidad de la entrevista.
   */
  voiceLevel: 'a1' | 'clear' | 'natural';
  /** voz elegida (identificador del sistema); vacío = la mejor que encuentre la app */
  voice: string;
  /** versión de la elección de voz (2 = llegó la voz natural) */
  voiceVer: number;
  sound: boolean;
  /** flashcard: ocultar el texto de la pregunta y solo oírla, como en la entrevista */
  listenOnly: boolean;
  /**
   * 'choice' (Aprendiz): siempre opciones para elegir.
   * 'auto' (Flashcards): opciones hasta acertarla 3 veces seguidas, luego flashcard.
   * 'typed' (Exacto): siempre escribir.
   */
  answerMode: 'auto' | 'choice' | 'typed';
  /** versión de los ajustes por defecto (para migrar guardados viejos) */
  modeVersion: number;
  state: string;
  rep: string;
  custom: { senators: string; governor: string; capital: string };
  /** fecha estimada del examen (AAAA-MM-DD) */
  examDate: string;
  dailyGoal: number;
}

export interface SaveData {
  version: 1;
  createdAt: string;
  stars: number;
  stickersOwned: string[];
  gold: string[];
  /** nivel de medalla ya reclamado */
  medals: Record<string, number>;
  /** sesiones desde el último regalo */
  gift: number;
  sessions: number;
  perfectSessions: number;
  mocksTaken: number;
  mocksPassed: number;
  daysStudied: number;
  lastDay: string;
  streak: number;
  bestStreak: number;
  /** preguntas respondidas hoy (meta diaria) */
  todayCount: number;
  cards: Record<number, Card>;
  history: HistoryItem[];
  settings: Settings;
  lastUpdateCheck: string;
  lastContentVersion: number;
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    stars: 0,
    stickersOwned: [],
    gold: [],
    medals: {},
    gift: 0,
    sessions: 0,
    perfectSessions: 0,
    mocksTaken: 0,
    mocksPassed: 0,
    daysStudied: 0,
    lastDay: '',
    streak: 0,
    bestStreak: 0,
    todayCount: 0,
    cards: {},
    history: [],
    settings: {
      lang: 'es',
      mode65: false,
      showEs: true,
      rate: 0.9,
      voiceLevel: 'a1',
      voice: '',
      voiceVer: 2,
      sound: true,
      listenOnly: false,
      answerMode: 'auto',
      modeVersion: 3,
      state: 'FL',
      rep: '',
      custom: { senators: '', governor: '', capital: '' },
      examDate: '',
      dailyGoal: 20,
    },
    lastUpdateCheck: '',
    lastContentVersion: 0,
  };
}

const KEY = 'civics-star-save';
localforage.config({ name: 'civics-star', storeName: 'progress' });

let data: SaveData = defaultSave();
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export const Store = {
  async load(): Promise<SaveData> {
    try {
      const stored = await localforage.getItem<SaveData>(KEY);
      if (stored && stored.version === 1) {
        const base = defaultSave();
        data = {
          ...base,
          ...stored,
          settings: { ...base.settings, ...stored.settings, custom: { ...base.settings.custom, ...stored.settings?.custom } },
        };
        // llegó la voz natural: pasar a ella una vez aunque antes se eligiera una del teléfono
        if ((stored.settings?.voiceVer ?? 1) < 2) {
          data.settings.voice = '';
          data.settings.voiceVer = 2;
        }
        // v2: se empieza con opciones (antes se pasaba a escribir muy pronto)
        if ((stored.settings?.modeVersion ?? 1) < 2) {
          data.settings.answerMode = 'choice';
          data.settings.modeVersion = 2;
        }
        // v3: llegan las flashcards; quien estaba en Aprendiz pasa a Flashcards
        // (sigue empezando con opciones; solo lo ya aprendido sale en flashcard)
        if (data.settings.modeVersion < 3) {
          if (data.settings.answerMode === 'choice') data.settings.answerMode = 'auto';
          data.settings.modeVersion = 3;
        }
      }
    } catch (e) {
      console.warn('No se pudo cargar el progreso; empiezo de cero', e);
    }
    // pedir que el sistema no borre el guardado para liberar espacio
    void navigator.storage?.persist?.();
    return data;
  },

  get(): SaveData {
    return data;
  },

  /** Guarda (con una pequeña espera para juntar cambios) y avisa a la pantalla. */
  save(): void {
    listeners.forEach((l) => l());
    clearTimeout(timer);
    timer = setTimeout(() => void this.flush(), 300);
  },

  async flush(): Promise<void> {
    clearTimeout(timer);
    try {
      await localforage.setItem(KEY, data);
    } catch (e) {
      console.warn('Error guardando', e);
    }
  },

  onChange(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** Copia de seguridad en texto (para pasarla a otro teléfono). */
  exportJson(): string {
    return JSON.stringify({ app: 'civics-star', data }, null, 0);
  },

  async importJson(text: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(text) as { app?: string; data?: SaveData };
      if (parsed.app !== 'civics-star' || parsed.data?.version !== 1) return false;
      const base = defaultSave();
      data = { ...base, ...parsed.data, settings: { ...base.settings, ...parsed.data.settings } };
      await this.flush();
      listeners.forEach((l) => l());
      return true;
    } catch {
      return false;
    }
  },

  async reset(): Promise<void> {
    data = defaultSave();
    await this.flush();
  },
};

// guardar al salir o al pasar la app a segundo plano
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void Store.flush();
  });
}
