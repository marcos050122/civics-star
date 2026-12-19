import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('localforage', () => {
  const mem = new Map<string, unknown>();
  return { default: { config: () => {}, getItem: async (k: string) => mem.get(k) ?? null, setItem: async (k: string, v: unknown) => void mem.set(k, v), removeItem: async (k: string) => void mem.delete(k) } };
});

const { QUESTIONS, SECTIONS } = await import('../src/data/questions');
const { BUNDLED, validateContent, answersFor } = await import('../src/core/content');
const { currentHolders, OFFICIALS, STATES } = await import('../src/data/officials');
const { buildDailySession, record, recordFlash, demoteToChoice, exerciseFor, cardOf, binomAtLeast, choicesFor, MASTERED_BOX } = await import('../src/core/srs');
const { Store, defaultSave } = await import('../src/core/store');
const { COLLECTIONS } = await import('../src/data/stickers');

describe('banco de preguntas', () => {
  it('tiene las 128 en orden, con traducción completa', () => {
    expect(QUESTIONS).toHaveLength(128);
    QUESTIONS.forEach((q, i) => {
      expect(q.n).toBe(i + 1);
      expect(q.a.length).toBe(q.aEs.length);
      if (!q.dyn) expect(q.a.length).toBeGreaterThanOrEqual(q.need ?? 1);
      expect(q.why.length).toBeGreaterThan(5);
      expect(SECTIONS.some((s) => s.id === q.sec)).toBe(true);
    });
  });
  it('marca exactamente 20 preguntas 65/20', () => {
    expect(QUESTIONS.filter((q) => q.s65).map((q) => q.n)).toEqual([2, 7, 12, 20, 30, 36, 38, 39, 44, 52, 61, 66, 74, 78, 86, 94, 113, 115, 121, 126]);
  });
  it('todas tienen 3 opciones incorrectas para elegir', () => {
    for (const q of QUESTIONS) if (!q.dyn) expect((q.wrong ?? []).length, `#${q.n}`).toBeGreaterThanOrEqual(3);
  });
  it('el contenido de fábrica es válido', () => expect(validateContent(BUNDLED)).toBe(true));
  it('rechaza contenido roto', () => {
    expect(validateContent({ ...BUNDLED, questions: QUESTIONS.slice(0, 10) })).toBe(false);
    expect(validateContent({ ...BUNDLED, schema: 2 })).toBe(false);
    expect(validateContent(null)).toBe(false);
  });
});

describe('cargos por fecha', () => {
  it('gobernador de Florida cambia el 5 de enero de 2027', () => {
    expect(currentHolders(STATES.FL.governor, '2026-12-18')[0].name).toBe('Ron DeSantis');
    expect(currentHolders(STATES.FL.governor, '2027-01-05')[0].name).toBe('Byron Donalds');
  });
  it('Speaker cambia el 3 de enero de 2027', () => {
    expect(currentHolders(OFFICIALS.speaker, '2027-01-02')[0].name).toBe('Mike Johnson');
    expect(currentHolders(OFFICIALS.speaker, '2027-03-01')[0].name).toBe('Hakeem Jeffries');
  });
  it('representante pide configurarse', () => {
    const q29 = QUESTIONS.find((q) => q.n === 29)!;
    expect(answersFor(q29).needsSetup).toBe(true);
    Store.get().settings.rep = 'Vern Buchanan';
    expect(answersFor(q29).a).toContain('Buchanan');
    Store.get().settings.rep = '';
  });
});

describe('repetición espaciada', () => {
  // cada respuesta 30 días después de la anterior: siempre "toca"
  let t = 0;
  const T = () => (t += 30 * 86_400_000);
  beforeEach(() => { Store.get().cards = {}; });
  it('con opciones llega a "conocida" (3); escribiendo llega a dominada', () => {
    for (let i = 0; i < 6; i++) record(1, true, 'choice', T());
    expect(cardOf(1)!.box).toBe(3);
    record(1, true, 'typed', T());
    expect(cardOf(1)!.box).toBe(MASTERED_BOX);
  });
  it('fallar la baja y la marca difícil', () => {
    for (let i = 0; i < 4; i++) record(2, true, 'typed', T());
    record(2, false, 'typed', T());
    expect(cardOf(2)!.box).toBe(1);
    expect(cardOf(2)!.lapses).toBe(1);
  });
  it('flashcard tras 3 aciertos seguidos con opciones', () => {
    Store.get().settings.answerMode = 'auto';
    const q = QUESTIONS.find((x) => x.n === 3)!;
    record(3, true, 'choice', T());
    record(3, true, 'choice', T());
    expect(exerciseFor(q)).toBe('choice');
    record(3, false, 'choice', T()); // falla: el contador vuelve a 0
    expect(cardOf(3)!.box).toBe(0);
    for (let i = 0; i < 3; i++) record(3, true, 'choice', T());
    expect(exerciseFor(q)).toBe('flash');
  });
  it('flashcard: "muy bien" salta una caja; 2 fallos seguidos vuelven a opciones', () => {
    Store.get().settings.answerMode = 'auto';
    const q = QUESTIONS.find((x) => x.n === 4)!;
    for (let i = 0; i < 3; i++) record(4, true, 'choice', T());
    recordFlash(4, 'easy', T());
    expect(cardOf(4)!.box).toBe(5);
    recordFlash(4, 'again', T()); // primer fallo: baja a 3 pero sigue en flashcard
    expect(cardOf(4)!.box).toBe(3);
    expect(exerciseFor(q)).toBe('flash');
    recordFlash(4, 'again', T()); // segundo seguido: vuelve a opciones
    expect(exerciseFor(q)).toBe('choice');
    for (let i = 0; i < 2; i++) record(4, true, 'choice', T());
    recordFlash(4, 'again', T());
    recordFlash(4, 'good', T()); // acertar reinicia los fallos
    recordFlash(4, 'again', T());
    expect(exerciseFor(q)).toBe('flash');
    demoteToChoice(4, T());
    expect(exerciseFor(q)).toBe('choice');
  });
  it('modo solo opciones nunca muestra flashcard', () => {
    Store.get().settings.answerMode = 'choice';
    for (let i = 0; i < 3; i++) record(5, true, 'choice', T());
    expect(exerciseFor(QUESTIONS.find((x) => x.n === 5)!)).toBe('choice');
    Store.get().settings.answerMode = 'auto';
  });
  it('repaso adelantado: con opciones sube si pasaron 10 min; en flashcard solo con "muy bien"', () => {
    const m = 60_000;
    record(6, true, 'choice', 0);
    record(6, true, 'choice', 5 * m); // a los 5 min: no sube
    expect(cardOf(6)!.box).toBe(1);
    record(6, true, 'choice', 16 * m); // 11 min después: sube aunque tocaba mañana
    record(6, true, 'choice', 30 * m);
    expect(cardOf(6)!.box).toBe(3);
    recordFlash(6, 'good', 40 * m); // en flashcard antes de tiempo: se queda
    expect(cardOf(6)!.box).toBe(3);
    recordFlash(6, 'easy', 50 * m); // "muy bien": la sé por completo
    expect(cardOf(6)!.box).toBe(5);
  });
  it('práctica del día mezcla repasos aunque nada toque todavía', () => {
    Store.get().settings.mode65 = false;
    const now = Date.now();
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) record(n, true, 'choice', now);
    const { questions, fresh } = buildDailySession(15, 5, now + 60_000);
    expect(fresh.size).toBe(5);
    expect(questions.length - fresh.size).toBe(8);
  });
  it('opciones incluyen la correcta y 4 en total', () => {
    for (const q of QUESTIONS.filter((x) => !x.dyn || x.dyn !== 'rep')) {
      const { options, correct } = choicesFor(q);
      expect(options).toContain(correct);
      expect(new Set(options).size, `#${q.n}`).toBe(4);
    }
  });
  it('probabilidad binomial', () => {
    expect(binomAtLeast(20, 12, 1)).toBeCloseTo(1);
    expect(binomAtLeast(20, 12, 0.6)).toBeGreaterThan(0.5);
    expect(binomAtLeast(20, 12, 0.6)).toBeLessThan(0.7);
  });
});

describe('modo de respuesta', () => {
  it('empieza en Aprendiz (solo opciones)', () => {
    expect(defaultSave().settings.answerMode).toBe('auto');
  });
});

describe('stickers de Star Boy', () => {
  it('se copió el catálogo con sus páginas', () => {
    expect(COLLECTIONS.length).toBeGreaterThanOrEqual(7);
    expect(COLLECTIONS[0].stickers.some((s) => s.id === 'perro')).toBe(true);
  });
});

describe('actualización de la app', async () => {
  const { compareVersions } = await import('../src/core/appUpdate');
  it('compara versiones', () => {
    expect(compareVersions('1.2.0', '1.1.9')).toBeGreaterThan(0);
    expect(compareVersions('v1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.1.0', '1.1.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1')).toBeLessThan(0);
  });
});

describe('stickers en inglés', async () => {
  const { ALL_COLLECTIONS } = await import('../src/data/stickers');
  const { STICKERS_EN } = await import('../src/data/stickersEn');
  it('todos los stickers tienen su inglés', () => {
    const ids = ALL_COLLECTIONS.flatMap((c) => c.stickers.map((s) => s.id));
    expect(ids.filter((id) => !STICKERS_EN[id])).toEqual([]);
  });
  it('frases cortas (A1)', () => {
    for (const [id, e] of Object.entries(STICKERS_EN)) expect(e.line.split(' ').length, id).toBeLessThanOrEqual(12);
  });
});
