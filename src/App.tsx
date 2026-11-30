import { Component, useEffect, useRef, type ReactNode } from 'react';
import { useGLTF, useProgress } from '@react-three/drei';
import { ASSETS } from './data/assetManifest';
import { useGame } from './systems/store';
import { attachInput, input, releasePointer, resetInput } from './systems/input';
import { audio } from './systems/AudioEngine';
import { initPlatform, platform, syncWakeLock } from './systems/platform';
import { GameCanvas } from './game/GameCanvas';
import { HUD } from './ui/HUD';
import { TouchControls } from './ui/TouchControls';
import {
  CreditsScreen, DeathScreen, DocumentScreen, EndingScreen, HowToPlay, InventoryScreen,
  KeypadScreen, LoadingScreen, MainMenu, PauseScreen, SettingsScreen,
} from './ui/Screens';

const IN_GAME = new Set(['playing', 'paused', 'inventory', 'document', 'keypad', 'dead', 'ending']);

/** If WebGL or the physics engine fails, say so instead of showing a black screen. */
class SceneBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[scene]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="scene-error">
        <h2>The ward failed to load</h2>
        <p>{this.state.error.message}</p>
        <p className="muted">
          This game needs WebGL 2. Check that hardware acceleration is on, then reload.
        </p>
        <button className="btn primary" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

/** phones held upright get a gentle nudge; the APK is locked to landscape */
function RotateHint() {
  return (
    <div className="rotate-hint">
      <div className="rotate-icon" />
      <span>Turn the phone sideways — the ward is wider than it is tall.</span>
    </div>
  );
}

export function App() {
  const phase = useGame((s) => s.phase);
  const isTouch = useGame((s) => s.isTouch);
  const setPhase = useGame((s) => s.setPhase);
  const setBoot = useGame((s) => s.setBoot);
  const refreshSaveFlag = useGame((s) => s.refreshSaveFlag);
  const setIsTouch = useGame((s) => s.setIsTouch);
  const setSettings = useGame((s) => s.setSettings);
  const progress = useProgress();
  const preloaded = useRef(false);
  const hostRef = useRef<HTMLDivElement>(null);

  /* ------------------------------------------------------------------ boot */
  useEffect(() => {
    if (preloaded.current) return;
    preloaded.current = true;
    refreshSaveFlag();

    initPlatform().then((p) => {
      const coarse = p.touch || p.native;
      setIsTouch(coarse);
      document.documentElement.classList.toggle('is-mobile', coarse);
      if (coarse) {
        // mobile-first defaults: fewer lights, no shadows, bigger look input
        const s = useGame.getState().settings;
        if (s.quality === 'medium') setSettings({ quality: 'low', sensitivity: 1.35, showFps: false });
      }
    });

    setBoot(0.03, 'Opening the case file…');

    // paint the procedural materials while the loading screen is up so the
    // first frame of the game does not stall (mobile WebViews are unforgiving)
    setTimeout(() => {
      import('./systems/materials').then((m) => { try { m.getMaterials(); } catch { /* ignore */ } }).catch(() => {});
    }, 60);
    let done = 0;
    const total = ASSETS.length;
    for (const a of ASSETS) {
      useGLTF.preload(a.url, false, true);
      done++;
      setBoot(0.05 + (done / total) * 0.25, `Cataloguing assets (${done}/${total})…`);
    }
  }, [refreshSaveFlag, setBoot, setIsTouch, setSettings]);

  /* --------------------------------------------------------------- loading */
  useEffect(() => {
    if (phase !== 'boot') return;
    let cancelled = false;
    const started = performance.now();
    const tick = () => {
      if (cancelled) return;
      const st = useGame.getState();
      const p = progress.total > 0 ? progress.loaded / progress.total : 0;
      const elapsed = (performance.now() - started) / 1000;
      // never let a slow or failed asset hold the game hostage
      const ready =
        (progress.total > 0 && progress.loaded >= progress.total) ||
        elapsed > 30 ||
        (progress.total === 0 && elapsed > 2.5);
      st.setBoot(Math.max(0.3, Math.min(0.98, 0.3 + p * 0.68)), ready ? 'Settling the dark…' : `Loading hospital assets… ${Math.round(p * 100)}%`);
      if (ready && elapsed > 1.2) {
        st.setBoot(1, 'Ready.');
        setTimeout(() => {
          if (useGame.getState().phase === 'boot') {
            useGame.getState().setPhase('menu');
            audio.setVolumes(st.settings.master, st.settings.music, st.settings.sfx);
          }
        }, 380);
      } else {
        setTimeout(tick, 180);
      }
    };
    tick();
    return () => { cancelled = true; };
  }, [phase, progress.loaded, progress.total]);

  /* --------------------------------------------------------- keep awake */
  useEffect(() => {
    syncWakeLock(phase === 'playing');
  }, [phase]);

  /* ----------------------------------------------------------- input setup */
  useEffect(() => {
    if (!IN_GAME.has(phase)) return;
    const canvas = hostRef.current?.querySelector('canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    resetInput();
    const detach = attachInput(canvas);
    return () => { detach(); releasePointer(); resetInput(); };
    // re-attach only when the game mounts/unmounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [IN_GAME.has(phase)]);

  /* -------------------------------------------------------- global hotkeys */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useGame.getState();
      if (e.code === 'F3') { e.preventDefault(); st.setShowDebug(!st.showDebug); return; }
      if (e.code === 'Escape') {
        if (st.phase === 'playing') { st.pauseGame(); releasePointer(); }
        else if (st.phase === 'paused') { st.resumeGame(); }
        else if (st.phase === 'inventory') { st.setPhase('playing'); }
        else if (st.phase === 'document') { st.openDoc(null); }
        else if (st.phase === 'keypad') { st.openKeypad(null); }
        return;
      }
      if (e.code === 'KeyI' || e.code === 'Tab') {
        if (st.phase === 'playing' || st.phase === 'inventory') {
          e.preventDefault();
          if (st.phase === 'playing') { releasePointer(); st.setPhase('inventory'); input.keys.clear(); }
          else st.setPhase('playing');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* ------------------------------------------------------- autosave / exit */
  useEffect(() => {
    const onHide = () => {
      const st = useGame.getState();
      if (IN_GAME.has(st.phase)) st.saveNow(true);
    };
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
    });
    return () => window.removeEventListener('beforeunload', onHide);
  }, []);

  const inGame = IN_GAME.has(phase);
  const showHud = phase === 'playing';

  return (
    <div className={`app ${isTouch ? 'is-touch' : ''}`} ref={hostRef}>
      {inGame ? <SceneBoundary><GameCanvas /></SceneBoundary> : null}

      {phase === 'boot' ? <LoadingScreen /> : null}
      {phase === 'menu' ? <MainMenu /> : null}
      {phase === 'howto' ? <HowToPlay /> : null}
      {phase === 'settings' ? <SettingsScreen /> : null}

      {showHud ? <HUD /> : null}
      {showHud && isTouch ? <TouchControls /> : null}
      {isTouch && !platform.native && inGame ? <RotateHint /> : null}

      {phase === 'paused' ? <PauseScreen /> : null}
      {phase === 'inventory' ? <InventoryScreen /> : null}
      {phase === 'document' ? <DocumentScreen /> : null}
      {phase === 'keypad' ? <KeypadScreen /> : null}
      {phase === 'dead' ? <DeathScreen /> : null}
      {phase === 'ending' ? <EndingScreen /> : null}
      {phase === 'credits' ? <CreditsScreen /> : null}

      <div className="grain" />
      <div className="scanlines" />
    </div>
  );
}
