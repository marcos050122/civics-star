import { Store } from './store';
import { COLLECTIONS, GOLD_COST, legendaryFor, stickerById, type Collection, type Sticker } from '../data/stickers';
import { isMastered } from './srs';
import { today } from '../data/officials';

// Recompensas: las MISMAS reglas y stickers del álbum de Star Boy (páginas que
// se abren por etapas, legendarios al completar una página, dorados, regalo
// cada 5 sesiones y medallas), pero ganadas estudiando para la ciudadanía.

export interface SessionSummary {
  kind: 'practice' | 'learn' | 'weak' | 'mock';
  total: number;
  /** acertadas al primer intento */
  correctFirst: number;
  passed?: boolean;
}

export interface SessionReward {
  stars: number;
  gift: boolean;
  newDay: boolean;
}

/** Cada cuántas sesiones se abre un regalo (como en Star Boy). */
export const GIFT_EVERY = 5;

export function starsForSession(s: SessionSummary): number {
  if (s.total === 0) return 0;
  let stars = 2 + Math.floor(s.correctFirst / 2);
  if (s.correctFirst === s.total && s.total >= 5) stars += 3;
  if (s.kind === 'mock') stars += s.passed ? 10 : 3;
  if (s.kind === 'weak') stars += 2; // repasar lo difícil cuesta más: se premia más
  return stars;
}

/** Cierra una sesión: estrellas, días seguidos, regalo e historial. */
export function finishSession(s: SessionSummary): SessionReward {
  const save = Store.get();
  const stars = starsForSession(s);
  save.stars += stars;
  save.sessions += 1;
  if (s.total >= 5 && s.correctFirst === s.total) save.perfectSessions += 1;
  if (s.kind === 'mock') {
    save.mocksTaken += 1;
    if (s.passed) save.mocksPassed += 1;
  }
  const newDay = markStudiedToday();
  save.gift += 1;
  const gift = save.gift >= GIFT_EVERY;
  if (gift) save.gift = 0;
  save.history.unshift({ at: new Date().toISOString(), kind: s.kind, right: s.correctFirst, total: s.total, passed: s.passed });
  save.history = save.history.slice(0, 60);
  Store.save();
  return { stars, gift, newDay };
}

/** Cuenta el día de estudio y la racha de días seguidos. */
export function markStudiedToday(): boolean {
  const save = Store.get();
  const t = today();
  if (save.lastDay === t) return false;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  save.streak = save.lastDay === today(y) ? save.streak + 1 : 1;
  save.bestStreak = Math.max(save.bestStreak, save.streak);
  save.lastDay = t;
  save.daysStudied += 1;
  save.todayCount = 0;
  return true;
}

/** Al abrir la app: reinicia el contador del día si cambió la fecha (sin tocar la racha). */
export function rollDay(): void {
  const save = Store.get();
  if (save.lastDay !== today() && save.todayCount) {
    save.todayCount = 0;
    Store.save();
  }
}

export function addStars(n: number): void {
  Store.get().stars += n;
  Store.save();
}

export function spendStars(n: number): boolean {
  const save = Store.get();
  if (save.stars < n) return false;
  save.stars -= n;
  Store.save();
  return true;
}

// ───────────── Álbum (mismas reglas que Star Boy) ─────────────

export interface StickerGain {
  sticker: Sticker;
  legendaries: Sticker[];
  opened: Collection[];
}

export const owns = (id: string) => Store.get().stickersOwned.includes(id);
export const isGold = (id: string) => Store.get().gold.includes(id);
export const ownedIn = (c: Collection) => c.stickers.filter((s) => owns(s.id)).length;
export const isOpen = (c: Collection) => Store.get().stickersOwned.length >= c.unlockAt;

export function syncLegendaries(): Sticker[] {
  const save = Store.get();
  const won: Sticker[] = [];
  const give = (s: Sticker | undefined) => {
    if (!s || owns(s.id)) return;
    save.stickersOwned.push(s.id);
    won.push(s);
  };
  for (const c of COLLECTIONS) if (ownedIn(c) === c.stickers.length) give(legendaryFor(c.id));
  if (COLLECTIONS.every((c) => owns(`l-${c.id}`))) give(stickerById('l-todo'));
  if (won.length) Store.save();
  return won;
}

export function gainSticker(sticker: Sticker): StickerGain {
  const before = COLLECTIONS.filter(isOpen);
  const save = Store.get();
  if (!owns(sticker.id)) save.stickersOwned.push(sticker.id);
  Store.save();
  const legendaries = syncLegendaries();
  return { sticker, legendaries, opened: COLLECTIONS.filter((c) => isOpen(c) && !before.includes(c)) };
}

export function buySticker(sticker: Sticker): StickerGain | null {
  if (sticker.rarity === 'legendario' || owns(sticker.id)) return null;
  return spendStars(sticker.cost) ? gainSticker(sticker) : null;
}

export function availableStickers(): Sticker[] {
  return COLLECTIONS.filter(isOpen)
    .flatMap((c) => c.stickers)
    .filter((s) => !owns(s.id))
    .sort((a, b) => a.cost - b.cost);
}

export const nextGoal = (): Sticker | null => availableStickers()[0] ?? null;

const GIFT_STARS = 15;

export function openGift(): { gain: StickerGain | null; stars: number } {
  const options = availableStickers();
  const easy = options.filter((s) => s.rarity !== 'epico');
  const pool = easy.length ? easy : options;
  if (!pool.length) {
    addStars(GIFT_STARS);
    return { gain: null, stars: GIFT_STARS };
  }
  return { gain: gainSticker(pool[Math.floor(Math.random() * pool.length)]), stars: 0 };
}

export function makeGold(sticker: Sticker): boolean {
  if (!owns(sticker.id) || isGold(sticker.id)) return false;
  if (!spendStars(GOLD_COST[sticker.rarity])) return false;
  Store.get().gold.push(sticker.id);
  Store.save();
  return true;
}

// ───────────── Medallas ─────────────

export interface Medal {
  id: string;
  icon: string;
  name: { es: string; en: string };
  goal: { es: string; en: string };
  tiers: [number, number, number];
  value: () => number;
}

export const MEDAL_STARS = [10, 25, 50] as const;
export const MEDAL_COLORS = ['#cd8032', '#a9b6c3', '#f5b800'] as const;

const mastered = () => Object.values(Store.get().cards).filter(isMastered).length;

export const MEDALS: Medal[] = [
  { id: 'estudio', icon: '📚', name: { es: 'Estudiante', en: 'Student' }, goal: { es: 'Sesiones de estudio', en: 'Study sessions' }, tiers: [10, 50, 150], value: () => Store.get().sessions },
  { id: 'experto', icon: '🧠', name: { es: 'Experto', en: 'Expert' }, goal: { es: 'Preguntas dominadas', en: 'Questions mastered' }, tiers: [20, 64, 128], value: mastered },
  { id: 'ciudadano', icon: '🗽', name: { es: 'Ciudadano', en: 'Citizen' }, goal: { es: 'Simulacros aprobados', en: 'Mock interviews passed' }, tiers: [1, 5, 15], value: () => Store.get().mocksPassed },
  { id: 'perfecto', icon: '🎯', name: { es: 'Perfecto', en: 'Perfect' }, goal: { es: 'Sesiones sin fallar', en: 'Perfect sessions' }, tiers: [3, 15, 50], value: () => Store.get().perfectSessions },
  { id: 'constante', icon: '📅', name: { es: 'Constante', en: 'Consistent' }, goal: { es: 'Días estudiados', en: 'Days studied' }, tiers: [3, 15, 45], value: () => Store.get().daysStudied },
  { id: 'racha', icon: '🔥', name: { es: 'En racha', en: 'On fire' }, goal: { es: 'Días seguidos', en: 'Days in a row' }, tiers: [3, 7, 21], value: () => Store.get().bestStreak },
  { id: 'coleccion', icon: '📒', name: { es: 'Coleccionista', en: 'Collector' }, goal: { es: 'Stickers', en: 'Stickers' }, tiers: [30, 60, 100], value: () => Store.get().stickersOwned.length },
  { id: 'dorado', icon: '✨', name: { es: 'Dorado', en: 'Golden' }, goal: { es: 'Stickers dorados', en: 'Golden stickers' }, tiers: [3, 20, 60], value: () => Store.get().gold.length },
];

export const medalTier = (m: Medal) => m.tiers.filter((t) => m.value() >= t).length;

export function claimableMedals(): number {
  const claimed = Store.get().medals;
  return MEDALS.filter((m) => medalTier(m) > (claimed[m.id] ?? 0)).length;
}

export function claimMedal(id: string): number {
  const save = Store.get();
  const m = MEDALS.find((x) => x.id === id);
  const claimed = save.medals[id] ?? 0;
  if (!m || medalTier(m) <= claimed) return 0;
  save.medals[id] = claimed + 1;
  const stars = MEDAL_STARS[claimed];
  addStars(stars);
  return stars;
}

export function albumHasNews(): boolean {
  const goal = nextGoal();
  return claimableMedals() > 0 || (goal !== null && Store.get().stars >= goal.cost);
}
