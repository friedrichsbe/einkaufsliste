/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Two targets from one codebase: the PWA (default) and the Capacitor Android app
// (`vite build --mode native`, or VITE_TARGET=native). Native: relative asset paths, no service worker.
export default defineConfig(({ mode }) => {
  const native = mode === 'native' || process.env.VITE_TARGET === 'native'
  return {
    base: native ? './' : (process.env.BASE_PATH ?? '/'),
    // Compile-time flag: in the web build every `if (__NATIVE__)` branch (and its Capacitor imports) is dropped.
    define: {
      __NATIVE__: JSON.stringify(native),
      __APP_VERSION__: JSON.stringify(process.env.APP_VERSION ?? process.env.npm_package_version ?? 'dev'),
    },
    plugins: [
      react(),
      VitePWA({
        disable: native,
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Korb – Einkaufsliste',
          short_name: 'Korb',
          description: 'Schnelle, lokale Einkaufsliste.',
          lang: 'de',
          theme_color: '#F6F5F1',
          background_color: '#237A4B',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '.',
          scope: '.',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}', 'assets/inter-latin-*.woff2'],
        },
      }),
    ],
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: false,
    },
  }
})
