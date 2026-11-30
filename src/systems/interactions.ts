/**
 * Interaction registry + resolution. Every door, note, pickup, keypad, valve,
 * generator and terminal in the level becomes an entry here. The player picks
 * the best candidate inside a view cone, and `interact()` performs the action.
 */
import type { DoorDef, FloorId, ThingDef } from '../data/types';
import { ALL_DOORS, FLOORS } from '../data/level';
import { DOCS, ITEMS } from '../data/story';
import { useGame, runtime, lockedByLabel } from './store';
import { audio } from './AudioEngine';
import { releasePointer } from './input';

export type InteractKind =
  | 'door' | 'note' | 'pickup' | 'keypad' | 'generator' | 'fusebox' | 'valve' | 'terminal' | 'exit' | 'inspect';

export interface Interactable {
  id: string;
  kind: InteractKind;
  floor: FloorId;
  x: number;
  z: number;
  y: number;
  label: string;
  thing?: ThingDef;
  door?: DoorDef;
  radius: number;
}

const KEY_LABELS: Record<string, string> = {
  key_brass: 'Brass Key', key_morgue: 'Morgue Key', key_master: 'Master Key',
  keycard: 'Research Keycard', fuse_main: 'Ceramic Fuse',
  tape_1: 'Dictation Tape I', tape_2: 'Dictation Tape II', tape_3: 'Dictation Tape III',
};

function thingLabel(t: ThingDef): string {
  switch (t.kind) {
    case 'note': return `Read: ${DOCS[t.doc ?? '']?.title ?? 'note'}`;
    case 'battery': return 'Pick up battery cell';
    case 'key': return `Take ${KEY_LABELS[t.item ?? ''] ?? 'key'}`;
    case 'fuse': return 'Take ceramic fuse';
    case 'tape': return `Take ${KEY_LABELS[t.item ?? ''] ?? 'tape'}`;
    case 'keypad': return `Use keypad (${t.data?.label ?? 'locked'})`;
    case 'generator': return 'Inspect generator';
    case 'fuseBox': return 'Open fuse box';
    case 'valve': return 'Turn coolant valve';
    case 'terminal': return `Use ${t.data?.label ?? 'terminal'}`;
    case 'corpse': return 'Inspect body';
    case 'creature': return 'Look closer';
    case 'gurney': return 'Inspect gurney';
    case 'locker': return 'Open locker';
    case 'cabinet': return 'Search cabinet';
    case 'shelf': return 'Search shelves';
    case 'crate': return 'Search crate';
    case 'barrel': return 'Inspect barrel';
    case 'desk': return 'Search desk';
    default: return 'Inspect';
  }
}

const PASSIVE = new Set(['chair', 'sink', 'pipe', 'blood', 'graffiti', 'sign', 'tombstone', 'statue', 'mausoleum', 'tree', 'fenceSection', 'gate', 'grave', 'lightPole', 'web', 'candelabra']);

let registry: Interactable[] | null = null;

export function getInteractables(): Interactable[] {
  if (registry) return registry;
  const list: Interactable[] = [];
  for (const f of FLOORS) {
    for (const d of f.doors) {
      if (d.sealed) continue;
      list.push({
        id: `door:${d.id}`, kind: 'door', floor: f.id, x: d.x, z: d.z,
        y: f.y + 1.2,
        label: d.label ? `${d.label}` : d.kind === 'gap' ? 'Doorway' : 'Door',
        door: d, radius: Math.max(0.8, d.width * 0.7),
      });
    }
    for (const t of f.things) {
      if (PASSIVE.has(t.kind)) {
        if (t.kind === 'sign' || t.kind === 'graffiti') {
          list.push({ id: `thing:${t.id}`, kind: 'inspect', floor: f.id, x: t.x, z: t.z, y: f.y + (t.y ?? 1.4), label: t.kind === 'graffiti' ? 'Read the writing' : 'Read the sign', thing: t, radius: 1.2 });
        }
        continue;
      }
      const kind: InteractKind =
        t.kind === 'note' ? 'note'
          : t.kind === 'battery' || t.kind === 'key' || t.kind === 'fuse' || t.kind === 'tape' ? 'pickup'
            : t.kind === 'keypad' ? 'keypad'
              : t.kind === 'generator' ? 'generator'
                : t.kind === 'fuseBox' ? 'fusebox'
                  : t.kind === 'valve' ? 'valve'
                    : t.kind === 'terminal' ? 'terminal' : 'inspect';
      list.push({
        id: `thing:${t.id}`, kind, floor: f.id, x: t.x, z: t.z,
        y: f.y + (t.y ?? 1.0), label: thingLabel(t), thing: t,
        radius: t.kind === 'note' || t.kind === 'battery' ? 1.05 : 1.35,
      });
    }
  }
  registry = list;
  return list;
}

export function findTarget(): Interactable | null {
  const s = useGame.getState();
  const all = getInteractables();
  const { x, z, y } = runtime.pos;
  const yaw = runtime.yaw;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  let best: Interactable | null = null;
  let bestScore = -Infinity;
  for (const it of all) {
    if (it.floor !== runtime.floor) continue;
    if (it.kind === 'pickup' || it.kind === 'note') {
      if (s.collected.includes(it.thing?.id ?? '')) continue;
    }
    const dx = it.x - x;
    const dz = it.z - z;
    const dist = Math.hypot(dx, dz);
    if (dist > (it.kind === 'door' ? 2.9 : 2.7)) continue;
    if (Math.abs((it.y - runtime.pos.y) - 1.2) > 1.9) continue;
    const dot = (dx * fx + dz * fz) / (dist || 1);
    if (dist > 0.8 && dot < 0.62) continue;
    const score = dot * 2 - dist * 0.35;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best;
}

export function promptFor(target: Interactable | null): string | null {
  if (!target) return null;
  const s = useGame.getState();
  if (target.kind === 'door' && target.door) {
    const d = target.door;
    const open = s.doors[d.id];
    if (d.lockedBy && !s.hasFlag(d.lockedBy) && !s.hasItem(d.lockedBy)) {
      return `${d.label ?? 'Door'} — needs ${lockedByLabel(d.lockedBy)}`;
    }
    return `${open ? 'Close' : 'Open'} ${d.label ?? 'door'}`;
  }
  if (target.kind === 'pickup' || target.kind === 'note') {
    if (s.collected.includes(target.thing?.id ?? '')) return null;
  }
  if (target.kind === 'generator') {
    if (s.hasFlag('power_on')) return 'Generator running';
    if (!s.hasItem('fuse_main') && !s.hasFlag('fuse_inserted')) return 'Generator — fuse missing';
    if (!s.hasFlag('fuse_inserted')) return 'Fit the ceramic fuse';
    return 'Start the generator';
  }
  if (target.kind === 'valve') {
    const v = (target.thing?.data?.valve as number) ?? 1;
    return s.hasFlag(`valve_${v}`) ? `Valve ${v} — open` : `Turn valve ${v}`;
  }
  if (target.kind === 'terminal') {
    if (s.hasFlag('evidence_complete')) return 'Override accepted';
    const tapes = ['tape_1', 'tape_2', 'tape_3'].filter((t) => s.hasItem(t)).length;
    return `Override terminal — evidence ${tapes}/3`;
  }
  return target.label;
}

export function interact() {
  const target = findTarget();
  if (!target) return;
  const s = useGame.getState();
  if (target.kind === 'door' && target.door) {
    const d = target.door;
    const lockedRequirement = d.lockedBy;
    if (lockedRequirement && !s.hasFlag(lockedRequirement) && !s.hasItem(lockedRequirement)) {
      audio.beep(false);
      s.notify(`Locked — needs ${lockedByLabel(lockedRequirement)}`, 'warn');
      return;
    }
    if (lockedRequirement && s.hasItem(lockedRequirement) && !s.hasFlag(lockedRequirement)) {
      s.setFlag(lockedRequirement, true);
      s.notify(`${lockedByLabel(lockedRequirement)} used`, 'info');
    }
    const open = s.doors[d.id];
    s.setDoor(d.id, !open);
    audio.creak({ x: d.x, y: runtime.pos.y + 1.2, z: d.z }, open ? 0.8 : 1);
    if (!open) audio.doorSlam({ x: d.x, y: runtime.pos.y + 1, z: d.z });
    runtime.lastNoise = performance.now();
    runtime.lastNoiseKind = 'interact';
    return;
  }

  const t = target.thing;
  if (!t) return;

  if (target.kind === 'note') {
    s.collect(t.id);
    releasePointer();
    s.openDoc(t.doc ?? null);
    audio.pickup();
    return;
  }
  if (target.kind === 'pickup') {
    if (s.collected.includes(t.id)) return;
    s.collect(t.id);
    if (t.item) {
      s.addItem(t.item, 1);
      if (t.item.startsWith('tape_')) s.setFlag(t.item, true);
    }
    audio.pickup();
    return;
  }
  if (target.kind === 'keypad') {
    const already = s.hasFlag(String(t.data?.opens ?? ''));
    if (already) { s.notify('Already unlocked', 'info'); return; }
    releasePointer();
    s.openKeypad(t.id);
    return;
  }
  if (target.kind === 'fusebox') {
    if (s.hasFlag('fuse_inserted')) { s.notify('The fuse is already seated', 'info'); return; }
    if (!s.hasItem('fuse_main')) { audio.beep(false); s.notify('A ceramic fuse is missing here', 'warn'); return; }
    s.removeItem('fuse_main', 1);
    s.setFlag('fuse_inserted', true);
    audio.electricHum(1.2);
    s.notify('Fuse seated. The holder snaps shut.', 'info');
    return;
  }
  if (target.kind === 'generator') {
    if (s.hasFlag('power_on')) { s.notify('The generator is already running', 'info'); return; }
    if (!s.hasFlag('fuse_inserted')) {
      if (!s.hasItem('fuse_main')) { audio.beep(false); s.notify('Dead. It needs a ceramic fuse.', 'warn'); return; }
      s.removeItem('fuse_main', 1);
      s.setFlag('fuse_inserted', true);
      s.notify('Fuse seated in the generator housing', 'info');
      return;
    }
    audio.electricHum(2.2);
    s.setFlag('power_on', true);
    s.notify('The generator catches. Lights stutter on across the west wing.', 'info');
    s.setObjective('read_records');
    window.dispatchEvent(new CustomEvent('ward:power'));
    return;
  }
  if (target.kind === 'valve') {
    const v = (target.thing?.data?.valve as number) ?? 1;
    if (s.hasFlag(`valve_${v}`)) { s.notify('Already open', 'info'); return; }
    s.setFlag(`valve_${v}`, true);
    audio.creak({ x: t.x, y: runtime.pos.y + 1, z: t.z }, 1.1);
    const opened = [1, 2, 3, 4].filter((n) => s.hasFlag(`valve_${n}`)).length;
    if (opened >= 4) {
      s.setFlag('valves_done', true);
      s.notify('All four valves open. The tunnel pressure drops.', 'info');
      window.dispatchEvent(new CustomEvent('ward:valves'));
    } else {
      s.notify(`Valve ${v} open — ${opened}/4`, 'info');
    }
    return;
  }
  if (target.kind === 'terminal') {
    if (s.hasFlag('evidence_complete')) { s.notify('The override is already primed', 'info'); return; }
    if (!s.hasFlag('valves_done')) {
      audio.beep(false);
      s.notify('The bulkhead is pressure-locked. Drain the coolant valves first.', 'warn');
      return;
    }
    const tapes = ['tape_1', 'tape_2', 'tape_3'].filter((x) => s.hasItem(x));
    if (tapes.length < 3) { audio.beep(false); s.notify(`Evidence incomplete (${tapes.length}/3)`, 'warn'); return; }
    if (!s.hasItem('key_master')) { audio.beep(false); s.notify('The override needs a master key', 'warn'); return; }
    s.setFlag('evidence_complete', true);
    s.setFlag('blast_open', true);
    s.setDoor('door_b_escape_bulkhead', true);
    audio.beep(true);
    s.notify('Override accepted. The blast door unlocks with a hiss.', 'info');
    window.dispatchEvent(new CustomEvent('ward:blast'));
    return;
  }
  if (target.kind === 'inspect') {
    if (t.kind === 'graffiti' || t.kind === 'sign') {
      s.notify(String(t.data?.text ?? '...'), 'info');
    } else if (t.kind === 'corpse') {
      s.notify('Cold. Long dead. The ID badge has been scratched away.', 'info');
    } else if (t.kind === 'cabinet' || t.kind === 'locker') {
      s.notify('Empty, except for the smell.', 'info');
    } else if (t.kind === 'shelf') {
      s.notify('Rotting cardboard, mould in the shape of fingers.', 'info');
    } else if (t.kind === 'gurney') {
      s.notify('The straps have been cut from the inside.', 'info');
    } else if (t.kind === 'creature') {
      s.notify('It does not move. It does not breathe. The eyes follow you anyway.', 'warn');
    } else if (t.kind === 'desk') {
      s.notify('Drawers emptied in a hurry.', 'info');
    } else {
      s.notify('Nothing useful.', 'info');
    }
  }
}

export function submitKeypad(code: string) {
  const s = useGame.getState();
  const all = getInteractables();
  const target = all.find((i) => i.thing?.id === s.keypadId);
  const expected = String(target?.thing?.data?.code ?? '');
  if (code === expected) {
    const opens = String(target?.thing?.data?.opens ?? '');
    s.setFlag(opens, true);
    audio.beep(true);
    s.notify('Access granted', 'info');
    s.openKeypad(null);
    // open the door it controls straight away
    if (opens === 'code_stair') { s.setDoor('door_stair_g', true); s.setDoor('door_stair_g_1_s', true); }
    if (opens === 'code_research') { s.setDoor('door_stair_e_1_e', true); }
    if (opens === 'code_lab') { s.setDoor('door_restricted_iso', true); }
  } else {
    audio.beep(false);
    s.notify('Access denied', 'warn');
    s.clearKeypad();
  }
}

export { KEY_LABELS, ITEMS };
