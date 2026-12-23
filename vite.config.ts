import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * Adds a Content Security Policy to the production build that forbids network requests
 * (connect-src 'none'), so the app cannot send your data anywhere even by mistake.
 * The page makes no outside requests at all: fonts are bundled, and the PNG export embeds them from
 * the app's own scripts, so connect-src stays 'none'.
 * Dev mode is left alone because Vite's hot reload needs inline scripts and a websocket.
 * Set SKIP_CSP=1 when the host already applies its own policy (for example the claude.ai preview).
 */
function privacyCsp(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // data: lets the exported image carry its embedded fonts.
    "font-src 'self' data:",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ')
  return {
    name: 'privacy-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      process.env.SKIP_CSP
        ? html
        : html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), privacyCsp()],
  // Relative paths so the built app also works from a subfolder or any static host.
  base: './',
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
