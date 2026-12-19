import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { target: 'es2020' },
  test: { environment: 'node' },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // se registra a mano en main.ts, solo en la versión web (en la APK los archivos ya van dentro)
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // el contenido nuevo (respuestas que cambian) siempre se pide a la red primero
        runtimeCaching: [
          { urlPattern: /content\/latest\.json$/, handler: 'NetworkFirst' },
          // voz natural: se guarda al escucharla (en la APK ya viene dentro)
          { urlPattern: /voice-en\//, handler: 'CacheFirst', options: { cacheName: 'voice-en', expiration: { maxEntries: 5000 } } },
        ],
      },
      manifest: {
        name: 'Civics Star — Ciudadanía USA',
        short_name: 'Civics Star',
        description: 'Prepárate para el examen de cívica de la naturalización (2025) en inglés, con ayuda en español.',
        lang: 'es',
        display: 'standalone',
        start_url: './',
        background_color: '#13294b',
        theme_color: '#13294b',
        icons: [{ src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
} as never);
