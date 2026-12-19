import { ContentStore, answersFor } from './content';
import { Store, type Card } from './store';
import type { Question, SectionId } from '../data/questions';

// Repetición espaciada (sistema de cajas). Cada pregunta sube de caja al
// acertarla y vuelve atrás al fallarla; cuanto más alta la caja, más tiempo
// pasa hasta el próximo repaso. Las cajas altas solo se alcanzan recordando la
// respuesta sin opciones (flashcard o escribiéndola), como en la entrevista.
//
// Camino normal (modo Flashcards): con opciones hasta acertarla 3 veces
// seguidas (caja 3) y desde ahí en flashcard: la pregunta sin opciones, uno
// piensa la respuesta, la ve y se califica (no la sé / la sé / muy bien).

const MIN = 60_000;
/** espera hasta el próximo repaso según la caja */
export const INTERVALS = [0, 10 * MIN, 24 * 60 * MIN, 3 * 24 * 60 * MIN, 7 * 24 * 60 * MIN, 21 * 24 * 60 * MIN];
export const MASTERED_BOX = 4;

export type ExerciseKind = 'choice' | 'typed' | 'flash';

/** Autoevaluación de la flashcard. */
export type FlashRating = 'again' | 'good' | 'easy';

/**
 * Hasta qué caja puede subir una pregunta con cada tipo de ejercicio. Con
 * opciones se llega a "la conozco" (3); "dominada" (4+) exige recordarla sin
 * opciones, como en la entrevista.
 */
const MAX_BOX: Record<ExerciseKind, number> = { choice: 3, typed: 5, flash: 5 };
export const KNOWN_BOX = 3;

export function newCard(): Card {
  return { box: 0, due: 0, seen: 0, right: 0, wrong: 0, streak: 0, lapses: 0, last: 0 };
}

export function cardOf(n: number): Card | undefined {
  return Store.get().cards[n];
}

/** Registra una respuesta (la primera de la pregunta en la sesión). */
export function record(n: number, correct: boolean, kind: ExerciseKind, now = Date.now(), easy = false): Card {
  const save = Store.get();
  const c = save.cards[n] ?? newCard();
  const prevLast = c.last;
  c.seen += 1;
  c.last = now;
  if (correct) {
    c.right += 1;
    c.streak += 1;
    c.fmiss = 0;
    // "muy bien" en flashcard salta una caja más
    const step = easy && kind === 'flash' ? 2 : 1;
    // repaso adelantado (aún no tocaba): en la fase con opciones sube si pasaron
    // 10 min desde la última vez; ya en flashcard solo sube con "muy bien"
    const early = c.seen > 1 && now < c.due && !(easy && kind === 'flash') && (c.box >= KNOWN_BOX || now - prevLast < INTERVALS[1]);
    if (!early && c.box < MAX_BOX[kind]) c.box = Math.min(MAX_BOX[kind], c.box + step);
    // si ya estaba más arriba (aprendida escribiendo), acertar con opciones no la baja
  } else {
    c.wrong += 1;
    c.streak = 0;
    c.lapses += 1;
    if (kind === 'flash' && c.box >= KNOWN_BOX && !(c.fmiss ?? 0)) {
      // primer fallo en flashcard: sigue en flashcard, pero se repasa pronto
      c.fmiss = 1;
      c.box = KNOWN_BOX;
      c.due = now + INTERVALS[1];
      save.cards[n] = c;
      save.todayCount += 1;
      Store.save();
      return c;
    }
    // segundo fallo seguido (o fallo con opciones): vuelve a opciones
    c.fmiss = 0;
    c.box = c.box >= 3 ? 1 : 0;
  }
  c.due = now + INTERVALS[c.box];
  save.cards[n] = c;
  save.todayCount += 1;
  Store.save();
  return c;
}

/** Calificación de la flashcard → registro. */
export function recordFlash(n: number, rating: FlashRating, now = Date.now()): Card {
  return record(n, rating !== 'again', 'flash', now, rating === 'easy');
}

/** Segundo fallo de flashcard en la misma sesión: vuelve a practicarse con opciones. */
export function demoteToChoice(n: number, now = Date.now()): void {
  const c = Store.get().cards[n];
  if (!c) return;
  c.fmiss = 0;
  c.box = Math.min(c.box, 1);
  c.due = now;
  Store.save();
}

/** Nuevo acierto en el repaso de difíciles: con 3 seguidos deja de ser difícil. */
export function isWeak(c: Card | undefined): boolean {
  return !!c && c.lapses > 0 && c.streak < 3;
}

export const isMastered = (c: Card | undefined) => !!c && c.box >= MASTERED_BOX;

/** Preguntas que entran al estudio (las 20 con asterisco en modo 65/20). */
export function pool(): Question[] {
  const qs = ContentStore.get().questions;
  const list = Store.get().settings.mode65 ? qs.filter((q) => q.s65) : qs;
  // la del representante no se practica hasta que el usuario lo escriba
  return list.filter((q) => !answersFor(q).needsSetup);
}

export function dueQuestions(now = Date.now()): Question[] {
  const cards = Store.get().cards;
  return pool()
    .filter((q) => cards[q.n] && cards[q.n].due <= now)
    .sort((a, b) => cards[a.n].due - cards[b.n].due);
}

export function newQuestions(sec?: SectionId): Question[] {
  const cards = Store.get().cards;
  return pool().filter((q) => !cards[q.n] && (!sec || q.sec === sec));
}

export function weakQuestions(): Question[] {
  const cards = Store.get().cards;
  return pool()
    .filter((q) => isWeak(cards[q.n]))
    .sort((a, b) => cards[b.n].lapses - cards[a.n].lapses);
}

/** Tipo de ejercicio para la pregunta, según lo aprendida que está. */
export function exerciseFor(q: Question): ExerciseKind {
  const mode = Store.get().settings.answerMode;
  if (mode === 'choice') return 'choice';
  if (mode === 'typed') return 'typed';
  // modo Flashcards: opciones hasta acertarla 3 veces seguidas, luego flashcard
  const box = cardOf(q.n)?.box ?? 0;
  return box < KNOWN_BOX ? 'choice' : 'flash';
}

/** Preguntas ya vistas que aún no están dominadas (las que hay que seguir comprobando). */
export function inProgress(): Question[] {
  const cards = Store.get().cards;
  return pool().filter((q) => cards[q.n] && !isMastered(cards[q.n]));
}

/** Respuestas para pasar a flashcard (0 si ya está en flashcard). */
export function hitsToFlash(n: number): number {
  return Math.max(0, KNOWN_BOX - (cardOf(n)?.box ?? 0));
}

/**
 * Práctica del día: siempre mezcla repasos con nuevas.
 * 1. Lo que toca repasar hoy.
 * 2. Si no llega, refuerzo: ya vistas y no dominadas, primero las menos firmes
 *    y las que hace más tiempo que no salen (aunque aún no "toquen").
 * 3. Nuevas, menos cuantas más preguntas tengas a medio aprender.
 */
export function buildDailySession(size = 15, maxNew = 5, now = Date.now()): { questions: Question[]; fresh: Set<number> } {
  const cards = Store.get().cards;
  const learning = pool().filter((q) => cards[q.n] && cards[q.n].box < KNOWN_BOX).length;
  const newCap = learning >= 30 ? 0 : learning >= 20 ? 2 : learning >= 12 ? 3 : maxNew;
  const due = dueQuestions(now);
  const fresh = newQuestions().slice(0, Math.min(newCap, Math.max(0, size - due.length)));
  const reviews = due.slice(0, size - fresh.length);
  if (reviews.length < size - fresh.length) {
    const taken = new Set(reviews.map((q) => q.n));
    const extra = inProgress()
      .filter((q) => !taken.has(q.n))
      .sort((a, b) => cards[a.n].box - cards[b.n].box || cards[a.n].last - cards[b.n].last)
      .slice(0, size - fresh.length - reviews.length);
    reviews.push(...extra);
  }
  // todo dominado y sin nuevas: repaso libre de las más antiguas
  if (!reviews.length && !fresh.length)
    reviews.push(...pool().filter((q) => cards[q.n]).sort((a, b) => cards[a.n].last - cards[b.n].last).slice(0, size));
  return { questions: shuffle([...reviews, ...fresh]), fresh: new Set(fresh.map((q) => q.n)) };
}

/** ¿Ya conviene pasar a flashcards? (modo Aprendiz y conoce la mitad o más eligiendo) */
export function readyForTyping(): boolean {
  if (Store.get().settings.answerMode !== 'choice') return false;
  const s = stats();
  return s.known >= Math.ceil(s.total / 2);
}

// ───────────── Qué tan listo está ─────────────

/** Probabilidad estimada de acertar una pregunta según su caja. */
const P_BY_BOX = [0.35, 0.5, 0.65, 0.8, 0.92, 0.97];
const P_UNSEEN = 0.15;

export function knowProbability(q: Question): number {
  const c = cardOf(q.n);
  return c ? P_BY_BOX[c.box] : P_UNSEEN;
}

/** P(X ≥ k) con X ~ Binomial(n, p). */
export function binomAtLeast(n: number, k: number, p: number): number {
  let total = 0;
  let coef = 1;
  for (let i = 0; i <= n; i++) {
    if (i > 0) coef = (coef * (n - i + 1)) / i;
    if (i >= k) total += coef * p ** i * (1 - p) ** (n - i);
  }
  return total;
}

/** Probabilidad de aprobar hoy: 12 de 20 (o 6 de 10 en modo 65/20). */
export function passProbability(): number {
  const all = ContentStore.get().questions;
  const mode65 = Store.get().settings.mode65;
  const qs = mode65 ? all.filter((q) => q.s65) : all;
  const p = qs.reduce((s, q) => s + knowProbability(q), 0) / qs.length;
  return mode65 ? binomAtLeast(10, 6, p) : binomAtLeast(20, 12, p);
}

export interface Stats {
  total: number;
  mastered: number;
  /** las conoce al menos eligiendo entre opciones */
  known: number;
  learning: number;
  fresh: number;
  weak: number;
  due: number;
}

export function stats(): Stats {
  const all = ContentStore.get().questions;
  const qs = Store.get().settings.mode65 ? all.filter((q) => q.s65) : all;
  const cards = Store.get().cards;
  let mastered = 0;
  let known = 0;
  let learning = 0;
  let weak = 0;
  for (const q of qs) {
    const c = cards[q.n];
    if (!c) continue;
    if (c.box >= KNOWN_BOX) known++;
    if (isMastered(c)) mastered++;
    else learning++;
    if (isWeak(c)) weak++;
  }
  return { total: qs.length, mastered, known, learning, fresh: qs.length - mastered - learning, weak, due: dueQuestions().length };
}

export function sectionStats(sec: SectionId): { total: number; mastered: number; seen: number } {
  const all = ContentStore.get().questions.filter((q) => q.sec === sec);
  const qs = Store.get().settings.mode65 ? all.filter((q) => q.s65) : all;
  const cards = Store.get().cards;
  return {
    total: qs.length,
    mastered: qs.filter((q) => isMastered(cards[q.n])).length,
    seen: qs.filter((q) => cards[q.n]).length,
  };
}

// ───────────── Opciones para elegir ─────────────

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(arr: T[], n: number) => shuffle(arr).slice(0, n);

/** Cuatro opciones; para "Name two/three..." cada opción es un grupo. */
export function choicesFor(q: Question): { options: string[]; correct: string } {
  const { a, wrong } = answersFor(q);
  const need = q.need ?? 1;
  // con cargos solo se muestra el nombre completo (no el apellido suelto)
  const accepted = q.dyn ? [a[0]] : a;
  if (need === 1) {
    const correct = pick(accepted, 1)[0];
    const options = shuffle([correct, ...pick(wrong.filter((w) => !accepted.includes(w)), 3)]);
    return { options, correct };
  }
  const join = (xs: string[]) => (xs.length === 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')}, and ${xs[xs.length - 1]}`);
  const correct = join(pick(accepted, need));
  const bad = new Set<string>();
  let guard = 0;
  while (bad.size < 3 && guard++ < 50) {
    const nWrong = 1 + Math.floor(Math.random() * Math.min(need, wrong.length));
    const group = shuffle([...pick(wrong, nWrong), ...pick(accepted, need - nWrong)]);
    bad.add(join(group));
  }
  return { options: shuffle([correct, ...bad]), correct };
}
