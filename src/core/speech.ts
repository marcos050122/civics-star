import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Store } from './store';

// Voz en inglés pensada para quien está aprendiendo el idioma (nivel A1):
// - habla despacio y parte la frase en trozos cortos con una pausa entre ellos,
// - elige la voz en inglés de EE. UU. de mejor calidad que haya en el teléfono
//   (preferimos las que funcionan sin internet),
// - puede leer palabra por palabra para practicar la pronunciación.
// En el teléfono usa el motor de voz de Android; en el navegador, el del sistema.

const native = Capacitor.isNativePlatform();

export type VoiceLevel = 'a1' | 'clear' | 'natural';

/** Velocidad y pausas de cada nivel (1 = velocidad normal del motor de voz). */
export const LEVELS: Record<VoiceLevel, { rate: number; pause: number; maxWords: number }> = {
  a1: { rate: 0.68, pause: 450, maxWords: 5 },
  clear: { rate: 0.85, pause: 220, maxWords: 9 },
  natural: { rate: 1, pause: 0, maxWords: 99 },
};

/** Ritmo para palabra por palabra. */
const WORD_RATE = 0.6;
const WORD_PAUSE = 320;

export interface VoiceOption {
  id: string;
  label: string;
  offline: boolean;
}

// ───────── elegir voz ─────────

interface RawVoice { id: string; name: string; lang: string; offline: boolean; index: number }

let voicesCache: RawVoice[] | null = null;

/** Las voces del sistema en inglés de EE. UU. (o cualquier inglés si no hay de EE. UU.). */
async function englishVoices(): Promise<RawVoice[]> {
  if (voicesCache) return voicesCache;
  let all: RawVoice[] = [];
  try {
    if (native) {
      const { voices } = await TextToSpeech.getSupportedVoices();
      // en Android el código de la voz (ej. "en-us-x-sfg-local") viene en voiceURI
      all = voices.map((v, index) => ({ id: v.voiceURI || v.name, name: v.voiceURI || v.name, lang: v.lang, offline: v.localService !== false && !/network/i.test(v.voiceURI ?? ''), index }));
    } else if (window.speechSynthesis) {
      let vs = window.speechSynthesis.getVoices();
      if (!vs.length) {
        await new Promise((r) => { window.speechSynthesis.onvoiceschanged = r; setTimeout(r, 1200); });
        vs = window.speechSynthesis.getVoices();
      }
      all = vs.map((v, index) => ({ id: v.voiceURI || v.name, name: v.name, lang: v.lang, offline: v.localService, index }));
    }
  } catch {
    all = [];
  }
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const us = all.filter((v) => norm(v.lang).startsWith('en-us'));
  const en = us.length ? us : all.filter((v) => norm(v.lang).startsWith('en'));
  // ordenar: primero las de mejor calidad conocidas, luego las que funcionan sin internet
  const score = (v: RawVoice) => {
    const n = v.name.toLowerCase();
    let s = 0;
    if (/natural|neural|enhanced|premium|online \(natural\)/.test(n)) s += 50; // navegador (Edge, Chrome, Safari)
    if (/google us english|aria|jenny|samantha|ava/.test(n)) s += 30;
    const g = n.match(/en-us-x-(\w{3})/)?.[1]; // voces de Google en Android
    if (g) s += ({ sfg: 40, tpf: 36, iog: 32, iob: 30, tpc: 28, iol: 26, iom: 24, tpd: 22 } as Record<string, number>)[g] ?? 10;
    if (v.offline) s += 15;
    return s;
  };
  // en el teléfono, solo voces que funcionan sin internet (las "network" son las mismas pero necesitan conexión)
  const usable = native && en.some((v) => v.offline) ? en.filter((v) => v.offline && !/-language$/.test(v.id)) : en;
  voicesCache = [...usable].sort((a, b) => score(b) - score(a));
  return voicesCache;
}

/** Voces para el menú de Ajustes, la recomendada primero. */
export async function listVoices(): Promise<VoiceOption[]> {
  const vs = await englishVoices();
  return vs.map((v, i) => ({ id: v.id, offline: v.offline, label: `${i === 0 ? '⭐ ' : ''}${prettyName(v.name, i)}` }));
}

/** Voces de Google en Android: mujer u hombre. */
const GOOGLE_GENDER: Record<string, 'f' | 'm'> = { sfg: 'f', tpf: 'f', iog: 'f', iob: 'f', tpc: 'f', iol: 'm', iom: 'm', tpd: 'm' };

function prettyName(name: string, i: number): string {
  const g = name.match(/en-us-x-(\w{3})/i)?.[1]?.toLowerCase();
  if (g) {
    const gender = GOOGLE_GENDER[g];
    return `Voz ${i + 1}${gender === 'f' ? ' · mujer' : gender === 'm' ? ' · hombre' : ''}`;
  }
  return name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*English.*$/i, '').replace(/\s*\(.*?\)\s*/g, ' ').trim() || `Voz ${i + 1}`;
}

async function chosenVoice(): Promise<RawVoice | undefined> {
  const vs = await englishVoices();
  const want = Store.get().settings.voice;
  return vs.find((v) => v.id === want) ?? vs[0];
}

// ───────── preparar el texto ─────────

/** Limpia el texto para que la voz lo lea claro. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/[“”"*]/g, '')
    .replace(/\s*\(\d[\d,.]*\)/g, '') // "Twenty-seven (27)": el número escrito ya se dice
    // paréntesis: "(the)" se lee seguido; uno largo, con una pausa
    .replace(/\(([^)]*)\)/g, (_m, inner: string) => (inner.trim().split(/\s+/).length <= 2 ? ` ${inner} ` : `, ${inner},`))
    .replace(/&/g, ' and ')
    .replace(/\bU\.S\.(?=\s|$|[,?])/g, 'U.S.')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.?!])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/^,\s*|,\s*$/g, '')
    .trim();
}

const BREAK_BEFORE = /^(of|and|or|but|in|on|at|to|for|from|with|that|who|which|what|when|where|because|during|before|after|under|by)$/i;

/** Parte la frase en trozos cortos (por signos de puntuación y antes de palabras como "of", "and", "in"…). */
export function phrases(text: string, maxWords: number): string[] {
  const out: string[] = [];
  for (const part of cleanForSpeech(text).split(/(?<=[,.?!;:])\s+/)) {
    const words = part.split(' ').filter(Boolean);
    if (words.length <= maxWords) {
      if (words.length) out.push(words.join(' '));
      continue;
    }
    let cur: string[] = [];
    for (const w of words) {
      if (cur.length >= 2 && (cur.length >= maxWords || BREAK_BEFORE.test(w))) {
        out.push(cur.join(' '));
        cur = [];
      }
      cur.push(w);
    }
    if (cur.length) {
      // no dejar una palabra suelta al final
      if (cur.length === 1 && out.length) out[out.length - 1] += ` ${cur[0]}`;
      else out.push(cur.join(' '));
    }
  }
  return out;
}

/** Palabras para leer una por una (sin signos). */
export function words(text: string): string[] {
  return cleanForSpeech(text)
    .split(/\s+/)
    .map((w) => {
      const t = w.replace(/[,?!;:]+$/, '');
      return /^([A-Za-z]\.)+$/.test(t) ? t : t.replace(/^[^\w']+|[^\w']+$/g, ''); // "U.S." se queda igual
    })
    .filter(Boolean);
}

// ───────── hablar ─────────

let token = 0;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sayOnce(text: string, lang: string, rate: number, voice?: RawVoice): Promise<void> {
  if (native) {
    await TextToSpeech.speak({ text, lang, rate, pitch: 1, volume: 1, category: 'playback', ...(voice && lang.startsWith('en') ? { voice: voice.index } : {}) });
    return;
  }
  const synth = window.speechSynthesis;
  if (!synth) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = rate;
  if (lang.startsWith('en') && voice) {
    const v = synth.getVoices()[voice.index];
    if (v) u.voice = v;
  } else {
    const v = synth.getVoices().find((x) => x.lang.replace('_', '-').startsWith(lang.slice(0, 2)));
    if (v) u.voice = v;
  }
  await new Promise<void>((resolve) => {
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

function cancelCurrent(): void {
  if (native) void TextToSpeech.stop().catch(() => undefined);
  else window.speechSynthesis?.cancel();
}

/**
 * Lee un texto. En inglés usa el nivel elegido en Ajustes (A1: despacio y por
 * frases cortas). Se puede forzar otro nivel con `level`.
 */
export async function speak(text: string, lang: 'en-US' | 'es-US' = 'en-US', level?: VoiceLevel): Promise<void> {
  const my = ++token;
  cancelCurrent();
  try {
    if (!lang.startsWith('en')) {
      await sayOnce(cleanForSpeech(text), lang, 0.95);
      return;
    }
    const lv = LEVELS[level ?? Store.get().settings.voiceLevel ?? 'a1'];
    const voice = await chosenVoice();
    const parts = lv.pause ? phrases(text, lv.maxWords) : [cleanForSpeech(text)];
    for (let i = 0; i < parts.length; i++) {
      if (my !== token) return;
      await sayOnce(parts[i], lang, lv.rate, voice);
      if (i < parts.length - 1 && my === token) await wait(lv.pause);
    }
  } catch (e) {
    console.warn('Sin voz disponible', e);
  }
}

/** Lee una sola palabra, muy despacio. */
export async function speakWord(word: string): Promise<void> {
  const my = ++token;
  cancelCurrent();
  try {
    const voice = await chosenVoice();
    if (my === token) await sayOnce(word, 'en-US', WORD_RATE, voice);
  } catch {
    /* sin voz */
  }
}

/** Lee palabra por palabra; avisa qué palabra va (para resaltarla). */
export async function speakWords(list: string[], onWord: (i: number) => void): Promise<void> {
  const my = ++token;
  cancelCurrent();
  try {
    const voice = await chosenVoice();
    for (let i = 0; i < list.length; i++) {
      if (my !== token) return;
      onWord(i);
      await sayOnce(list[i], 'en-US', WORD_RATE, voice);
      if (my === token) await wait(WORD_PAUSE);
    }
  } catch {
    /* sin voz */
  } finally {
    if (my === token) onWord(-1);
  }
}

export function stopSpeech(): void {
  token++;
  cancelCurrent();
}

/** ¿Hay voz en inglés? (para avisar si falta instalarla) */
export async function hasEnglishVoice(): Promise<boolean> {
  try {
    if (native) {
      const { languages } = await TextToSpeech.getSupportedLanguages();
      return languages.some((l) => l.toLowerCase().startsWith('en'));
    }
    return !!window.speechSynthesis;
  } catch {
    return false;
  }
}
