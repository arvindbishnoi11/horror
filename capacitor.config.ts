import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android / iOS wrapper configuration.
 *
 * The web build in `dist/` is loaded from the app bundle, so the game is fully
 * playable offline: every model, texture and sound is generated or shipped
 * locally. `androidScheme: 'https'` gives the WebView a secure origin, which is
 * required for the Web Audio API, pointer lock and the screen wake lock.
 */
const config: CapacitorConfig = {
  appId: 'com.forgottenward.game',
  appName: 'The Forgotten Ward',
  webDir: 'dist',
  android: {
    // HTTPS for the bundled app: secure context, no cleartext traffic needed
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#04060a',
  },
  ios: {
    backgroundColor: '#04060a',
    contentInset: 'never',
    limitsNavigationsToAppBoundDomains: false,
  },
  server: {
    androidScheme: 'https',
    // no remote server: the game runs entirely from the bundle
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 600,
      backgroundColor: '#04060a',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
