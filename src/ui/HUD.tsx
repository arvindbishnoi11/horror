import { useEffect, useRef, useState } from 'react';
import { useGame, runtime } from '../systems/store';
import { input } from '../systems/input';
import { OBJECTIVES } from '../data/story';
import { FLOOR_NAMES } from '../data/level';
import { PLAYER, FLASHLIGHT } from '../data/gameConfig';

function Bars() {
  const battery = useGame((s) => s.battery);
  const stamina = useGame((s) => s.stamina);
  const health = useGame((s) => s.health);
  const torch = useGame((s) => s.flashlightOn);
  return (
    <div className="hud-bars">
      <div className={`bar battery ${torch ? '' : 'off'} ${battery < FLASHLIGHT.flickerThreshold ? 'low' : ''}`}>
        <span className="bar-label">TORCH</span>
        <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(0, battery)}%` }} /></div>
        <span className="bar-value">{Math.round(battery)}%</span>
      </div>
      <div className={`bar stamina ${stamina < 18 ? 'low' : ''}`}>
        <span className="bar-label">BREATH</span>
        <div className="bar-track"><div className="bar-fill" style={{ width: `${(stamina / PLAYER.maxStamina) * 100}%` }} /></div>
      </div>
      <div className={`bar health ${health < 40 ? 'low' : ''}`}>
        <span className="bar-label">BODY</span>
        <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(0, health)}%` }} /></div>
      </div>
    </div>
  );
}

function Crosshair() {
  const target = useGame((s) => s.notifications); // re-render trigger placeholder
  const [, force] = useState(0);
  const active = useRef(false);
  useEffect(() => {
    const id = setInterval(() => {
      const has = !!runtime.interactionTarget;
      if (has !== active.current) {
        active.current = has;
        force((n) => n + 1);
      }
    }, 120);
    return () => clearInterval(id);
  }, []);
  void target;
  const has = !!runtime.interactionTarget;
  return (
    <div className={`crosshair ${has ? 'active' : ''}`}>
      <span className="ch-dot" />
      <span className="ch-ring" />
    </div>
  );
}

function Prompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 140);
    return () => clearInterval(id);
  }, []);
  const t = runtime.interactionTarget;
  if (!t) return null;
  return (
    <div className="prompt">
      <span className="key">E</span>
      <span>{t.label}</span>
    </div>
  );
}

function Notifications() {
  const list = useGame((s) => s.notifications);
  return (
    <div className="notifications">
      {list.map((n) => (
        <div key={n.id} className={`note-toast ${n.kind}`}>{n.text}</div>
      ))}
    </div>
  );
}

function Subtitles() {
  const text = useGame((s) => s.subtitle);
  useEffect(() => {
    if (!text) return;
    const id = setTimeout(() => useGame.getState().setSubtitle(null), 6500);
    return () => clearTimeout(id);
  }, [text]);
  if (!text) return null;
  return <div className="subtitle">{text}</div>;
}

function PointerHint() {
  const isTouch = useGame((s) => s.isTouch);
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    if (isTouch) return;
    const id = setInterval(() => setLocked(input.locked), 300);
    return () => clearInterval(id);
  }, [isTouch]);
  if (isTouch || locked) return null;
  return (
    <div className="pointer-hint">
      <span className="ph-mouse" />
      Click to look around
    </div>
  );
}

export function HUD() {
  const objective = useGame((s) => s.objective);
  const battery = useGame((s) => s.battery);
  const health = useGame((s) => s.health);
  const showFps = useGame((s) => s.settings.showFps);
  const fps = useGame((s) => s.fps);
  const floor = useGame((s) => s.phase === 'playing' ? runtime.floor : 0);
  const [hint, setHint] = useState(true);
  const obj = OBJECTIVES[objective];

  useEffect(() => {
    const id = setTimeout(() => setHint(false), 22000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="hud">
      <div className="hud-vignette" />
      {health < 45 ? <div className="hud-damage" style={{ opacity: 0.25 + (1 - health / 45) * 0.55 }} /> : null}
      {battery < FLASHLIGHT.flickerThreshold && battery > 0 ? <div className="hud-lowbatt" /> : null}
      <Crosshair />
      <Prompt />
      <PointerHint />
      <div className="hud-top">
        <div className="objective">
          <span className="obj-label">OBJECTIVE</span>
          <span className="obj-text">{obj?.text ?? 'Explore the hospital'}</span>
          {obj?.hint ? <span className="obj-hint">{obj.hint}</span> : null}
        </div>
        <div className="hud-loc">
          <span>{FLOOR_NAMES[floor as -1 | 0 | 1 | 2] ?? ''}</span>
          {showFps ? <span className="fps">{fps} FPS</span> : null}
        </div>
      </div>
      <Bars />
      <Notifications />
      <Subtitles />
      {hint ? (
        <div className="hud-keys">
          <span><b>WASD</b> move</span>
          <span><b>Mouse</b> look</span>
          <span><b>Shift</b> run</span>
          <span><b>Ctrl</b> kneel</span>
          <span><b>E</b> interact</span>
          <span><b>F</b> torch</span>
          <span><b>R</b> battery</span>
          <span><b>I</b> pack</span>
          <span><b>Esc</b> pause</span>
        </div>
      ) : null}
    </div>
  );
}
