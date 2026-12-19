import type { CapacitorConfig } from '@capacitor/cli';

// App Android: todo el contenido (128 preguntas, traducciones, stickers) va dentro
// de la APK y funciona sin internet. Internet solo se usa, si hay, para buscar
// respuestas actualizadas (funcionarios que cambian por elecciones).
const config: CapacitorConfig = {
  appId: 'com.civicsstar.app',
  appName: 'Civics Star',
  webDir: 'dist',
  backgroundColor: '#13294b',
  android: { allowMixedContent: false },
  plugins: {
    // la app va de borde a borde: Capacitor pasa el tamaño real de la barra de
    // estado y de los botones de Android (atrás/inicio) como --safe-area-inset-*
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover' },
  },
};

export default config;
