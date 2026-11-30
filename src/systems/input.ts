/** Keyboard / mouse / touch input, decoupled from React. */

export const input = {
  keys: new Set<string>(),
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  mouseDX: 0,
  mouseDY: 0,
  interactPressed: false,
  flashlightPressed: false,
  inventoryPressed: false,
  pausePressed: false,
  reloadPressed: false,
  mapPressed: false,
  debugPressed: false,
  locked: false,
  enabled: false,
  sensitivity: 1,
  invertY: false,
};

export const touchInput = {
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  sprint: false,
  crouch: false,
  interact: false,
  flashlight: false,
  active: false,
};

export function resetInput() {
  input.keys.clear();
  input.forward = 0;
  input.right = 0;
  input.mouseDX = 0;
  input.mouseDY = 0;
  touchInput.moveX = 0;
  touchInput.moveY = 0;
  touchInput.lookX = 0;
  touchInput.lookY = 0;
}

const ACTION_KEYS = new Set(['KeyE', 'KeyF', 'KeyI', 'KeyR', 'Tab', 'KeyM', 'F3']);

export function attachInput(canvas: HTMLCanvasElement) {
  const onKeyDown = (e: KeyboardEvent) => {
    input.keys.add(e.code);
    if (ACTION_KEYS.has(e.code)) e.preventDefault();
    if (e.code === 'KeyE') input.interactPressed = true;
    if (e.code === 'KeyF') input.flashlightPressed = true;
    if (e.code === 'KeyI' || e.code === 'Tab') input.inventoryPressed = true;
    if (e.code === 'KeyR') input.reloadPressed = true;
    if (e.code === 'Escape') input.pausePressed = true;
    if (e.code === 'KeyM') input.mapPressed = true;
    if (e.code === 'F3') input.debugPressed = true;
  };
  const onKeyUp = (e: KeyboardEvent) => input.keys.delete(e.code);
  const onMouseMove = (e: MouseEvent) => {
    if (!input.locked) return;
    input.mouseDX += e.movementX ?? 0;
    input.mouseDY += e.movementY ?? 0;
  };
  const onPointerLock = () => {
    input.locked = document.pointerLockElement === canvas;
  };
  const onClick = () => {
    if (!input.locked && input.enabled) {
      canvas.requestPointerLock?.();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('pointerlockchange', onPointerLock);
  canvas.addEventListener('click', onClick);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('pointerlockchange', onPointerLock);
    canvas.removeEventListener('click', onClick);
  };
}

export function releasePointer() {
  if (document.pointerLockElement) document.exitPointerLock();
}

/** consumed once per frame by the player controller */
export function sampleInput() {
  const k = input.keys;
  let forward = 0;
  let right = 0;
  if (k.has('KeyW') || k.has('ArrowUp')) forward += 1;
  if (k.has('KeyS') || k.has('ArrowDown')) forward -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) right += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) right -= 1;
  forward += touchInput.moveY;
  right += touchInput.moveX;
  const len = Math.hypot(forward, right);
  if (len > 1) { forward /= len; right /= len; }
  input.forward = forward;
  input.right = right;
  input.sprint = k.has('ShiftLeft') || k.has('ShiftRight') || touchInput.sprint;
  input.crouch = k.has('ControlLeft') || k.has('ControlRight') || k.has('KeyC') || touchInput.crouch;
  return input;
}
