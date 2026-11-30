/**
 * Platform glue: Android/iOS wrapper detection, hardware back button, screen
 * wake lock and canvas context-loss reporting. Everything is a no-op in a plain
 * desktop browser.
 */
import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import * as THREE from 'three';
import { useGame } from './store';
import { releasePointer } from './input';

export const platform = {
  native: false,
  android: false,
  ios: false,
  touch: false,
  ready: false,
  /** true while the app is in the foreground */
  foreground: true,
};

function detectTouch() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches === true ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints ?? 0) > 0
  );
}

/* --------------------------------------------------------------- wake lock */

let wakeLock: { release?: () => Promise<void>; released?: boolean } | null = null;

export async function requestWakeLock() {
  if (wakeLock && !wakeLock.released) return;
  const nav = navigator as Navigator & { wakeLock?: { request: (type: string) => Promise<any> } };
  if (!nav.wakeLock) return;
  try {
    wakeLock = await nav.wakeLock.request('screen');
    wakeLock?.release && (wakeLock as any).addEventListener?.('release', () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}

export async function releaseWakeLock() {
  try {
    if (wakeLock && !wakeLock.released) await wakeLock.release?.();
  } catch { /* ignore */ }
  wakeLock = null;
}

/* ------------------------------------------------------------ back button */

let lastBack = 0;

function handleBack(): boolean {
  const s = useGame.getState();
  switch (s.phase) {
    case 'playing':
      releasePointer();
      s.pauseGame();
      return true;
    case 'paused':
      s.resumeGame();
      return true;
    case 'inventory':
    case 'document':
    case 'keypad':
      s.setPhase('playing');
      return true;
    case 'howto':
    case 'settings':
    case 'credits':
      s.setPhase(s.prevPhase === 'paused' ? 'paused' : 'menu');
      return true;
    case 'ending':
    case 'dead':
      s.setPhase('menu');
      return true;
    default:
      // on the main menu: press twice within 2 s to leave the game
      if (Date.now() - lastBack < 2000) {
        NativeApp.exitApp().catch(() => {});
        return true;
      }
      lastBack = Date.now();
      s.notify('Press back again to leave the ward', 'info');
      return true;
  }
}

/* ------------------------------------------------------------------- init */

export async function initPlatform() {
  if (platform.ready) return platform;
  platform.ready = true;

  platform.native = Capacitor.isNativePlatform();
  const plat = Capacitor.getPlatform();
  platform.android = plat === 'android';
  platform.ios = plat === 'ios';
  platform.touch = detectTouch() || (platform.native && !platform.android && !plat?.startsWith('web'));

  if (platform.native) {
    document.documentElement.classList.add('native');
    document.documentElement.classList.add(`native-${plat}`);
    try {
      await NativeApp.addListener('backButton', () => { handleBack(); });
      await NativeApp.addListener('appStateChange', ({ isActive }) => {
        platform.foreground = isActive;
        const s = useGame.getState();
        if (!isActive) {
          // leaving the app: stop the clock, keep the progress
          if (s.phase === 'playing') { releasePointer(); s.pauseGame(); }
          s.saveNow(true);
          releaseWakeLock();
        } else if (s.phase === 'playing') {
          requestWakeLock();
        }
      });
    } catch {
      /* plugin missing — the game still works */
    }
  }

  window.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseWakeLock();
    } else if (useGame.getState().phase === 'playing') {
      requestWakeLock();
    }
  });

  return platform;
}

/** keep the display awake while the ward is open */
export function syncWakeLock(active: boolean) {
  if (active) requestWakeLock();
  else releaseWakeLock();
}

/* ------------------------------------------------- webgl context recovery */

export function watchContextLoss(gl: THREE.WebGLRenderer) {
  const canvas = gl.domElement;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    const s = useGame.getState();
    s.notify('The graphics context was lost. Reloading the ward…', 'warn');
    setTimeout(() => {
      if (lost) window.location.reload();
    }, 1200);
  });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; });
}
