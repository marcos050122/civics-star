import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { Store } from './store';

// Voz: en el teléfono usa el motor de voz de Android (funciona sin internet con
// las voces instaladas); en el navegador, la voz del sistema.

const native = Capacitor.isNativePlatform();

export async function speak(text: string, lang: 'en-US' | 'es-US' = 'en-US', rate?: number): Promise<void> {
  const r = rate ?? Store.get().settings.rate;
  const clean = text.replace(/[“”"]/g, '').replace(/\*/g, '');
  try {
    if (native) {
      await TextToSpeech.stop();
      await TextToSpeech.speak({ text: clean, lang, rate: r, pitch: 1, volume: 1, category: 'playback' });
      return;
    }
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang;
    u.rate = r;
    const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith(lang.slice(0, 2)) && /US|United States/i.test(`${v.lang} ${v.name}`))
      ?? synth.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)));
    if (voice) u.voice = voice;
    await new Promise<void>((resolve) => {
      u.onend = () => resolve();
      u.onerror = () => resolve();
      synth.speak(u);
    });
  } catch (e) {
    console.warn('Sin voz disponible', e);
  }
}

export function stopSpeech(): void {
  if (native) void TextToSpeech.stop().catch(() => undefined);
  else window.speechSynthesis?.cancel();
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
