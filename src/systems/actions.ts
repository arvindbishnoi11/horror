/**
 * Player actions that both the keyboard and the UI can trigger.
 * Keeping them here means the touch build has exactly the same behaviour as the
 * desktop build — no button is a fake.
 */
import { FLASHLIGHT } from '../data/gameConfig';
import { audio } from './AudioEngine';
import { runtime, useGame } from './store';

export function toggleFlashlight() {
  const s = useGame.getState();
  if (runtime.battery <= 0.5) {
    s.notify('The torch is dead. You need a battery cell.', 'warn');
    return;
  }
  s.setFlashlight(!runtime.flashlightOn);
  audio.click();
}

export function fitBattery() {
  const s = useGame.getState();
  if (!s.hasItem('battery')) {
    s.notify('No spare battery cells', 'warn');
    return false;
  }
  if (runtime.battery >= FLASHLIGHT.maxCharge - 2) {
    s.notify('The battery is still full', 'info');
    return false;
  }
  s.removeItem('battery', 1);
  s.setBattery(Math.min(FLASHLIGHT.maxCharge, runtime.battery + FLASHLIGHT.batteryCharge));
  audio.click();
  s.notify('Battery swapped', 'info');
  return true;
}

export function canFitBattery() {
  const s = useGame.getState();
  return s.hasItem('battery') && runtime.battery < FLASHLIGHT.maxCharge - 2;
}
