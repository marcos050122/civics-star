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
  const hasNatural = Object.keys(await loadClips()).length > 0;
  const phone = vs.map((v, i) => ({ id: v.id, offline: v.offline, label: `${hasNatural ? '📱 ' : i === 0 ? '⭐ ' : ''}${prettyName(v.name, i)}` }));
  return hasNatural ? [{ id: NATURAL_VOICE, offline: true, label: '⭐ Voz natural de Civics Star (alta calidad)' }, ...phone] : phone;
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
  // (con la voz natural elegida, esto solo se usa para lo que la app no trae grabado)
}

import { cleanForSpeech, phrases, voiceKey, wordKey } from './speechText';
import { LETTER_NAMES } from './voiceShared';
export { cleanForSpeech, phrases, words } from './speechText';

// ───────── voz natural (audios de Kokoro dentro de la app) ─────────
// La app trae grabada con voz neural cada pregunta, respuesta, palabra y
// sticker en inglés (tools/voice-catalog.ts + tools/tts/generate.py). Si un
// texto no está (p. ej. el nombre de tu representante) o eliges una voz del
// teléfono en Ajustes, habla el motor de voz de Android.

/** Valor de Ajustes → voz para la voz natural de la app. */
export const NATURAL_VOICE = '';
/** "Claro": el audio normal un poco más lento (sin cambiar el tono). */
const CLEAR_RATE = 0.88;

let clips: Record<string, string> | null = null;
let clipsLoading: Promise<Record<string, string>> | null = null;

function loadClips(): Promise<Record<string, string>> {
  if (clips) return Promise.resolve(clips);
  clipsLoading ??= fetch('voice-en/manifest.json')
    .then((r) => (r.ok ? r.json() : { clips: {} }))
    .then((m: { clips?: Record<string, string> }) => (clips = m.clips ?? {}))
    .catch(() => (clips = {}));
  return clipsLoading;
}
// empezar a cargar la lista enseguida
void loadClips();

const useNatural = () => (Store.get().settings.voice ?? NATURAL_VOICE) === NATURAL_VOICE;

/** El archivo de audio para una clave, si la app lo trae. */
async function clipFor(key: string, kind: 'n' | 's' | 'w'): Promise<string | null> {
  if (!useNatural()) return null;
  const file = (await loadClips())[key];
  return file ? `voice-en/${file}.${kind}.ogg` : null;
}

const player = typeof Audio !== 'undefined' ? new Audio() : null;

/** Toca un audio y espera a que termine (o a que lo corten). */
function playClip(src: string, rate = 1): Promise<boolean> {
  if (!player) return Promise.resolve(false);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      player.onended = player.onerror = player.onpause = null;
      resolve(ok);
    };
    player.onended = () => done(true);
    player.onpause = () => done(true);
    player.onerror = () => done(false);
    player.src = src;
    player.playbackRate = rate;
    (player as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    player.play().catch(() => done(false));
  });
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
  if (player && !player.paused) player.pause();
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
    const lvName = level ?? Store.get().settings.voiceLevel ?? 'a1';
    const clip = await clipFor(voiceKey(text), lvName === 'a1' ? 's' : 'n');
    if (my !== token) return;
    if (clip && (await playClip(clip, lvName === 'clear' ? CLEAR_RATE : 1))) return;
    if (my !== token) return;
    const lv = LEVELS[lvName];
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

/** Dice una palabra (o una letra con `letter`), despacio. */
async function sayWord(word: string, letter: boolean): Promise<void> {
  const clip = await clipFor(letter ? `l:${word.toUpperCase()}` : wordKey(word), 'w');
  if (clip && (await playClip(clip))) return;
  const voice = await chosenVoice();
  await sayOnce(letter ? (LETTER_NAMES[word.toUpperCase()] ?? word) : word, 'en-US', WORD_RATE, voice);
}

/** Lee una sola palabra, muy despacio. */
export async function speakWord(word: string): Promise<void> {
  const my = ++token;
  cancelCurrent();
  try {
    if (my === token) await sayWord(word, false);
  } catch {
    /* sin voz */
  }
}

async function speakList(list: string[], onWord: (i: number) => void, letters: boolean): Promise<void> {
  const my = ++token;
  cancelCurrent();
  try {
    for (let i = 0; i < list.length; i++) {
      if (my !== token) return;
      onWord(i);
      await sayWord(list[i], letters);
      if (my === token) await wait(letters ? 180 : WORD_PAUSE);
    }
  } catch {
    /* sin voz */
  } finally {
    if (my === token) onWord(-1);
  }
}

/** Lee palabra por palabra; avisa qué palabra va (para resaltarla). */
export const speakWords = (list: string[], onWord: (i: number) => void) => speakList(list, onWord, false);
/** Deletrea letra por letra. */
export const speakLetters = (list: string[], onWord: (i: number) => void) => speakList(list, onWord, true);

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
