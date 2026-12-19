import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import './styles.css';
import { Capacitor } from '@capacitor/core';
import { ContentStore } from './core/content';
import { canSelfUpdate, checkAppUpdate, pendingRelease } from './core/appUpdate';
import { rollDay } from './core/rewards';
import { stopSpeech } from './core/speech';
import { Store } from './core/store';
import { setupBackButton } from './core/backButton';
import { dropAllModals, h, L, modal } from './ui/dom';
import { albumScreen, medalsScreen } from './ui/rewardsUi';
import {
  exploreScreen, homeScreen, showAppUpdate, learnScreen, mockScreen, practice, progressScreen, settingsScreen, weakDrill, type Go,
} from './ui/screens';

// Rutas con "#". El botón atrás de Android lo maneja core/backButton.ts.

const root = document.getElementById('app')!;

const routes: Record<string, (go: Go) => void> = {
  home: (go) => homeScreen(root, go),
  practice: (go) => practice(root, go),
  learn: (go) => learnScreen(root, go),
  weak: (go) => weakDrill(root, go),
  mock: (go) => mockScreen(root, go),
  explore: (go) => exploreScreen(root, go),
  album: (go) => albumScreen(root, () => go('home')),
  medals: (go) => medalsScreen(root, () => go('home')),
  progress: (go) => progressScreen(root, go),
  settings: (go) => settingsScreen(root, go),
};

const go: Go = (route) => {
  if (route === 'home') {
    // volver al inicio sin acumular historial
    if (location.hash && location.hash !== '#home') history.replaceState(null, '', '#home');
    render();
  } else location.hash = route;
};

function render() {
  stopSpeech();
  dropAllModals();
  const route = location.hash.slice(1) || 'home';
  (routes[route] ?? routes.home)(go);
  root.scrollTo?.(0, 0);
  window.scrollTo(0, 0);
}

function welcome() {
  const close = modal(
    h('div', { class: 'stack center' },
      h('div', { class: 'big-emoji' }, '🗽⭐'),
      h('h2', null, L('¡Bienvenido a Civics Star!', 'Welcome to Civics Star!')),
      h('p', null, L(
        'Vas a aprender las 128 preguntas del examen de cívica (versión 2025) en inglés, con traducción y explicaciones en español.',
        'You’ll learn all 128 civics questions (2025 version) in English.')),
      h('ul', { class: 'welcome-list' },
        h('li', null, L('📚 Aprende 5 preguntas a la vez, con su explicación.', '📚 Learn 5 questions at a time.')),
        h('li', null, L('🔁 Lo que falles vuelve hasta que lo aciertes.', '🔁 What you miss comes back until you get it.')),
        h('li', null, L('🎤 Termina con simulacros como la entrevista real.', '🎤 Finish with real-style mock interviews.')),
        h('li', null, L('⭐ Gana estrellas y colecciona los mismos stickers que tu hijo en Star Boy.', '⭐ Earn stars and collect the same stickers as your child in Star Boy.')),
      ),
      h('p', { class: 'muted small' }, L('Todo se guarda en este teléfono y funciona sin internet.', 'Everything is saved on this device and works offline.')),
    ),
    { footer: h('button', { class: 'btn primary big', onclick: () => close() }, L('¡Empezar!', 'Let’s start!')) },
  );
}

/** Caché sin internet: en la web con service worker; en la APK no hace falta y estorbaría al actualizar. */
async function setupOffline() {
  if (!('serviceWorker' in navigator)) return;
  if (Capacitor.isNativePlatform()) {
    // versiones anteriores lo registraron dentro de la app: quitarlo para que siempre se vea la versión instalada
    const regs = await navigator.serviceWorker.getRegistrations();
    if (regs.length) {
      await Promise.all(regs.map((r) => r.unregister()));
      for (const k of await caches.keys()) await caches.delete(k);
    }
    return;
  }
  const { registerSW } = await import('virtual:pwa-register');
  registerSW({ immediate: true });
}

async function boot() {
  void setupOffline();
  await Store.load();
  await ContentStore.load();
  rollDay();
  window.addEventListener('hashchange', render);
  setupBackButton(() => location.hash.slice(1) || 'home', go);
  render();
  if (!Store.get().sessions && !Store.get().history.length && !localStorage.getItem('cs-welcomed')) {
    localStorage.setItem('cs-welcomed', '1');
    welcome();
  }
  // buscar versión nueva de la app al abrir (si hay internet); aparece un aviso en el inicio
  if (canSelfUpdate()) {
    void checkAppUpdate().then(() => {
      const rel = pendingRelease();
      if (!rel) return;
      if ((location.hash.slice(1) || 'home') === 'home') render();
      // ventana de aviso: una vez por cada versión nueva (después queda el aviso en el inicio)
      if (localStorage.getItem('cs-update-shown') !== rel.version && !document.querySelector('.modal-back')) {
        localStorage.setItem('cs-update-shown', rel.version);
        showAppUpdate(rel);
      }
    });
  }
  // buscar respuestas nuevas en silencio una vez por semana (si hay internet)
  const last = Store.get().lastUpdateCheck;
  if (!last || Date.now() - new Date(last).getTime() > 7 * 86_400_000) {
    void ContentStore.checkForUpdates().then((r) => {
      if (r.status === 'updated' && (location.hash.slice(1) || 'home') === 'home') render();
    });
  }
}

void boot();
