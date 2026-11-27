/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITEPULSE_PREMIUM_OTP: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
