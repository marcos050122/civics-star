// Botón "atrás" de Android: navega dentro de la app en vez de cerrarla.
//  1. Si hay una ventana abierta, la cierra.
//  2. Si la pantalla tiene su botón atrás/salir (marcado con data-back), lo
//     toca: así se respetan las preguntas como "¿Salir del simulacro?".
//  3. En el inicio: el primer toque avisa; el segundo (antes de 2 s) sale.
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { closeTopModal, L, toast } from '../ui/dom';
import type { Go } from '../ui/screens';

const EXIT_WINDOW_MS = 2000;

export function setupBackButton(currentRoute: () => string, go: Go): void {
  if (!Capacitor.isNativePlatform()) return;
  let lastPress = 0;
  void App.addListener('backButton', () => {
    if (closeTopModal()) return;
    if (currentRoute() !== 'home') {
      const back = document.querySelector<HTMLElement>('[data-back]');
      if (back) back.click();
      else go('home');
      return;
    }
    const now = Date.now();
    if (now - lastPress < EXIT_WINDOW_MS) {
      void App.exitApp();
      return;
    }
    lastPress = now;
    toast(L('Toca atrás otra vez para salir', 'Press back again to exit'), EXIT_WINDOW_MS);
  });
}
