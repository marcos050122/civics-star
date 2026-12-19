/// <reference types="vite/client" />
declare const __APP_VERSION__: string;
interface ImportMetaEnv {
  readonly VITE_CHANNEL?: 'github' | 'play' | 'web';
  readonly VITE_UPDATE_URL?: string;
}
