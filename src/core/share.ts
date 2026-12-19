// Compartir la app: abre el menú de Android (WhatsApp, SMS, correo…) con un
// mensaje y el enlace a la página de descarga.
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { L, toast } from '../ui/dom';
import { CHANNEL } from './appUpdate';

/** Página de descarga (GitHub Pages, carpeta docs/ del repo). */
export const DOWNLOAD_PAGE = 'https://marcos050122.github.io/civics-star/';
/** Cuando esté en Play Store, la versión "play" comparte este enlace. */
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.civicsstar.app';

export const shareUrl = () => (CHANNEL === 'play' ? PLAY_URL : DOWNLOAD_PAGE);

export async function shareApp(): Promise<void> {
  const url = shareUrl();
  const title = 'Civics Star';
  const text = L(
    '🗽⭐ Estoy estudiando para el examen de ciudadanía de EE. UU. con Civics Star: las 128 preguntas en inglés con traducción al español, práctica y simulacros. Es gratis, descárgala aquí:',
    '🗽⭐ I’m studying for the U.S. citizenship civics test with Civics Star: all 128 questions, practice and mock interviews. It’s free, get it here:',
  );
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, url, dialogTitle: L('Compartir Civics Star', 'Share Civics Star') });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
  } catch (e) {
    // el usuario cerró el menú sin elegir: no es un error
    if (/cancel|abort/i.test(String((e as Error)?.message ?? e))) return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast(L('Enlace copiado ✓ Pégalo en WhatsApp o donde quieras.', 'Link copied ✓'), 3500);
  } catch {
    toast(url, 6000);
  }
}
