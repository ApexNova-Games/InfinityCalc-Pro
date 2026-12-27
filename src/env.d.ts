/// <reference types="vite/client" />

declare const __APP_TARGET__: 'web' | 'android' | 'ios' | 'itch';
declare const __IS_WEB_BUILD__: boolean;

interface ImportMetaEnv {
  readonly VITE_APP_TARGET?: string;
  readonly VITE_ADSENSE_SLOT_CALC?: string;
  readonly VITE_ADSENSE_SLOT_MATHLAB?: string;
  readonly VITE_ADSENSE_SLOT_CONTENT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
