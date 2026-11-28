import type { CapacitorConfig } from '@capacitor/cli'

// Native (Android) shell around the same web build. Build the web part with `npm run build:native`
// (relative paths, no service worker) before `npx cap sync android`.
const config: CapacitorConfig = {
  appId: 'dev.kiste.korb',
  appName: 'Korb',
  webDir: 'dist',
  android: {
    // Shown behind the WebView before the first paint (light paper background).
    backgroundColor: '#F6F5F1',
  },
  plugins: {
    SystemBars: {
      // Edge-to-edge: the page handles env(safe-area-inset-*) itself (see :root.native in index.css).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT',
    },
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#F6F5F1',
      showSpinner: false,
    },
  },
}

export default config
