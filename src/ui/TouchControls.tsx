import { useRef } from 'react';
import { touchInput, input } from '../systems/input';
import { useGame } from '../systems/store';

/**
 * On-screen controls for phones/tablets: a floating thumb-stick, a look pad and
 * the six actions that matter. Nothing here is a fake button — each one writes
 * to the same input record the keyboard uses.
 */
export function TouchControls() {
  const stickRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const stickId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const lookId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const sprint = useGame((s) => s.settings.quality);
  void sprint;

  /* ------------------------------------------------------------- joystick */
  const stickStart = (e: React.PointerEvent) => {
    stickId.current = e.pointerId;
    touchInput.active = true;
    const rect = stickRef.current!.getBoundingClientRect();
    origin.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const stickMove = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    const rect = stickRef.current!.getBoundingClientRect();
    let dx = e.clientX - rect.left - origin.current.x;
    let dy = e.clientY - rect.top - origin.current.y;
    const max = 46;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.moveX = dx / max;
    touchInput.moveY = -dy / max;
    // pushed to the rim = running
    touchInput.sprint = len > max * 0.92;
  };
  const stickEnd = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    touchInput.moveX = 0;
    touchInput.moveY = 0;
    touchInput.sprint = false;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0,0)';
  };

  /* ----------------------------------------------------------------- look */
  const lookStart = (e: React.PointerEvent) => {
    lookId.current = e.pointerId;
    touchInput.active = true;
    lastLook.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const lookMove = (e: React.PointerEvent) => {
    if (lookId.current !== e.pointerId) return;
    const dx = (e.clientX - lastLook.current.x) * 2.1;
    const dy = (e.clientY - lastLook.current.y) * 2.1;
    touchInput.lookX += dx;
    touchInput.lookY += dy;
    lastLook.current = { x: e.clientX, y: e.clientY };
  };
  const lookEnd = (e: React.PointerEvent) => {
    if (lookId.current !== e.pointerId) return;
    lookId.current = null;
  };

  const act = (fn: () => void) => (e: React.PointerEvent) => { e.preventDefault(); fn(); };

  return (
    <div className="touch-layer">
      <div className="look-pad" onPointerDown={lookStart} onPointerMove={lookMove} onPointerUp={lookEnd} onPointerCancel={lookEnd} />

      <div
        className="stick"
        ref={stickRef}
        onPointerDown={stickStart}
        onPointerMove={stickMove}
        onPointerUp={stickEnd}
        onPointerCancel={stickEnd}
      >
        <div className="stick-knob" ref={knobRef} />
      </div>

      <div className="touch-actions">
        <button className="tbtn interact" onPointerDown={act(() => { touchInput.interact = true; })}>E<span>use</span></button>
        <button className="tbtn torch" onPointerDown={act(() => { input.flashlightPressed = true; })}>F<span>torch</span></button>
        <button
          className="tbtn crouch"
          onPointerDown={act(() => { touchInput.crouch = true; })}
          onPointerUp={act(() => { touchInput.crouch = false; })}
          onPointerLeave={act(() => { touchInput.crouch = false; })}
        >
          ⌄<span>kneel</span>
        </button>
        <button className="tbtn pack" onPointerDown={act(() => { useGame.getState().setPhase('inventory'); })}>▦<span>pack</span></button>
        <button className="tbtn pause" onPointerDown={act(() => { useGame.getState().pauseGame(); })}>II<span>pause</span></button>
      </div>
    </div>
  );
}
