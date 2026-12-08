/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Cloudflare Turnstile public site key for the mail room form (`/mail`). */
  readonly VITE_TURNSTILE_SITE_KEY?: string
}
