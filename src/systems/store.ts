/**
 * Central game state (zustand).
 *
 * React state only holds things the UI has to react to. Per-frame values such as
 * the player's position live in `runtime` (a plain mutable object) so that a
 * 144 Hz game loop never re-renders the React tree.
 */
import { create } from 'zustand';
import type { FloorId } from '../data/types';
import { FLOORS, SPAWN, doorById } from '../data/level';
import { roomAt } from './LevelGeometry';
import { DOCS, ITEMS, OBJECTIVES, HORROR_EVENTS } from '../data/story';
import {
  SAVE_KEY, SAVE_VERSION, SETTINGS_KEY, FLASHLIGHT, PLAYER, QUALITY, DIFFICULTY,
  type DifficultyId, type ObjectiveId, type QualityPreset,
} from '../data/gameConfig';

export type Phase =
  | 'boot' | 'menu' | 'howto' | 'settings' | 'playing' | 'paused'
  | 'inventory' | 'document' | 'keypad' | 'dead' | 'ending' | 'credits';

export interface Settings {
  sensitivity: number;
  master: number;
  music: number;
  sfx: number;
  quality: QualityPreset['id'];
  difficulty: DifficultyId;
  invertY: boolean;
  showFps: boolean;
  headBob: boolean;
  autoQuality: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1,
  master: 0.85,
  music: 0.55,
  sfx: 0.9,
  quality: 'medium',
  difficulty: 'normal',
  invertY: false,
  showFps: false,
  headBob: true,
  autoQuality: true,
};

/** mutable, non-reactive runtime values */
export const runtime = {
  pos: { x: SPAWN.x, y: SPAWN.y, z: SPAWN.z },
  yaw: SPAWN.yaw,
  pitch: 0,
  floor: 0 as FloorId,
  crouching: false,
  sprinting: false,
  grounded: true,
  moving: false,
  speed: 0,
  flashlightOn: true,
  health: 100,
  battery: FLASHLIGHT.maxCharge,
  stamina: PLAYER.maxStamina,
  lastNoise: 0,
  lastNoiseKind: 'walk' as 'walk' | 'sprint' | 'crouch' | 'interact',
  interactionTarget: null as null | { id: string; label: string; kind: string },
  enemy: { active: false, floor: 0 as FloorId, x: 0, z: 0, state: 'idle' as string, distance: 999, visible: false },
  debug: false,
  fps: 0,
  playing: false,
};

export interface SavePayload {
  version: number;
  savedAt: number;
  playtime: number;
  floor: FloorId;
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  health: number;
  battery: number;
  flashlightOn: boolean;
  inventory: Record<string, number>;
  flags: Record<string, boolean>;
  doors: Record<string, boolean>;
  readDocs: string[];
  objective: string;
  difficulty: DifficultyId;
  settings: Settings;
  collected: string[];
  triggeredEvents: string[];
}

export interface GameState {
  phase: Phase;
  prevPhase: Phase;
  settings: Settings;
  objective: string;
  inventory: Record<string, number>;
  flags: Record<string, boolean>;
  doors: Record<string, boolean>;
  readDocs: string[];
  collected: string[];
  triggeredEvents: string[];
  documentId: string | null;
  keypadId: string | null;
  keypadValue: string;
  notifications: { id: number; text: string; kind: 'item' | 'info' | 'warn' }[];
  subtitle: string | null;
  health: number;
  battery: number;
  stamina: number;
  flashlightOn: boolean;
  playtime: number;
  deaths: number;
  hasSave: boolean;
  paused: boolean;
  isTouch: boolean;
  showDebug: boolean;
  fps: number;
  qualityOverride: QualityPreset['id'] | null;
  lastRoom: string | null;
  introStarted: boolean;
  endingShown: boolean;
  bootProgress: number;
  bootTask: string;

  // actions
  setPhase: (p: Phase) => void;
  setSettings: (s: Partial<Settings>) => void;
  setBoot: (progress: number, task: string) => void;
  startNewGame: () => void;
  continueGame: () => void;
  saveNow: (silent?: boolean) => boolean;
  loadSave: () => boolean;
  deleteSave: () => void;
  refreshSaveFlag: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  addItem: (item: string, count?: number) => void;
  removeItem: (item: string, count?: number) => boolean;
  hasItem: (item: string) => boolean;
  setFlag: (flag: string, value?: boolean) => void;
  hasFlag: (flag: string) => boolean;
  setDoor: (id: string, open: boolean) => void;
  isDoorOpen: (id: string) => boolean;
  toggleDoor: (id: string) => boolean;
  readDoc: (id: string) => void;
  openDoc: (id: string | null) => void;
  openKeypad: (id: string | null) => void;
  pressKeypad: (digit: string) => void;
  clearKeypad: () => void;
  notify: (text: string, kind?: 'item' | 'info' | 'warn') => void;
  setSubtitle: (text: string | null) => void;
  collect: (id: string) => void;
  isCollected: (id: string) => boolean;
  syncRuntime: () => void;
  setHealth: (v: number) => void;
  damage: (v: number) => void;
  setBattery: (v: number) => void;
  setStamina: (v: number) => void;
  setFlashlight: (on: boolean) => void;
  markEvent: (id: string) => void;
  hasEvent: (id: string) => boolean;
  setShowDebug: (v: boolean) => void;
  setFps: (v: number) => void;
  setObjective: (id: string) => void;
  finishGame: () => void;
  setIsTouch: (v: boolean) => void;
  cycleQuality: () => void;
  addPlaytime: (dt: number) => void;
  checkRoomTriggers: () => void;
  updateDerivedObjective: () => void;
}

let notifSeq = 1;

/** events that fire once when a flag becomes true (e.g. the power alarm) */
function fireFlagEvents() {
  const s = useGame.getState();
  for (const ev of HORROR_EVENTS) {
    if (!ev.flag || ev.room) continue;
    if (!s.flags[ev.flag]) continue;
    if (s.hasEvent(ev.id)) continue;
    s.markEvent(ev.id);
    window.dispatchEvent(new CustomEvent('ward:event', { detail: { id: ev.id } }));
  }
}

function freshDoors(): Record<string, boolean> {
  const d: Record<string, boolean> = {};
  for (const f of FLOORS) for (const door of f.doors) d[door.id] = !!door.startsOpen;
  return d;
}

function resetRuntime() {
  runtime.pos = { x: SPAWN.x, y: SPAWN.y, z: SPAWN.z };
  runtime.yaw = SPAWN.yaw;
  runtime.pitch = 0;
  runtime.floor = 0;
  runtime.health = 100;
  runtime.battery = 74;
  runtime.stamina = PLAYER.maxStamina;
  runtime.flashlightOn = true;
  runtime.enemy = { active: false, floor: 0, x: 0, z: 0, state: 'idle', distance: 999, visible: false };
  runtime.playing = true;
  runtime.crouching = false;
  runtime.sprinting = false;
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function loadSaveRaw(): SavePayload | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavePayload;
    if (!parsed || parsed.version !== SAVE_VERSION) return null;
    if (typeof parsed.floor !== 'number' || !parsed.pos) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const useGame = create<GameState>((set, get) => ({
  phase: 'boot',
  prevPhase: 'menu',
  settings: typeof localStorage !== 'undefined' ? loadSettings() : { ...DEFAULT_SETTINGS },
  objective: 'find_entrance',
  inventory: {},
  flags: {},
  doors: {},
  readDocs: [],
  collected: [],
  triggeredEvents: [],
  documentId: null,
  keypadId: null,
  keypadValue: '',
  notifications: [],
  subtitle: null,
  health: 100,
  battery: 74,
  stamina: PLAYER.maxStamina,
  flashlightOn: true,
  playtime: 0,
  deaths: 0,
  hasSave: typeof localStorage !== 'undefined' ? !!loadSaveRaw() : false,
  paused: false,
  isTouch: typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0),
  showDebug: false,
  fps: 0,
  qualityOverride: null,
  lastRoom: null,
  introStarted: false,
  endingShown: false,
  bootProgress: 0,
  bootTask: 'Waking the ward…',

  setPhase: (p) => set((s) => ({ phase: p, prevPhase: s.phase, paused: p === 'paused' })),
  setSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  },
  setBoot: (progress, task) => set({ bootProgress: progress, bootTask: task }),

  startNewGame: () => {
    resetRuntime();
    set({
      phase: 'playing', paused: false, objective: 'find_entrance', inventory: {},
      flags: {}, doors: freshDoors(), readDocs: [], collected: [], triggeredEvents: [],
      documentId: null, keypadId: null, keypadValue: '', notifications: [],
      health: 100, battery: 74, stamina: PLAYER.maxStamina, flashlightOn: true,
      playtime: 0, deaths: 0, lastRoom: null, endingShown: false, introStarted: true,
      subtitle: 'The cemetery gate is open. It should not be.',
    });
    get().notify('WASD move · Mouse look · F torch · E interact · Shift sprint · Ctrl kneel', 'info');
  },

  continueGame: () => {
    if (get().loadSave()) {
      set({ phase: 'playing', paused: false });
    } else {
      get().startNewGame();
    }
  },

  saveNow: (silent) => {
    const s = get();
    if (s.phase === 'dead' || s.phase === 'ending') return false;
    const payload: SavePayload = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      playtime: s.playtime,
      floor: runtime.floor,
      pos: { ...runtime.pos },
      yaw: runtime.yaw,
      pitch: runtime.pitch,
      health: runtime.health,
      battery: runtime.battery,
      flashlightOn: runtime.flashlightOn,
      inventory: s.inventory,
      flags: s.flags,
      doors: s.doors,
      readDocs: s.readDocs,
      objective: s.objective,
      difficulty: s.settings.difficulty,
      settings: s.settings,
      collected: s.collected,
      triggeredEvents: s.triggeredEvents,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      set({ hasSave: true });
      if (!silent) get().notify('Progress saved', 'info');
      return true;
    } catch {
      if (!silent) get().notify('Could not save (storage full?)', 'warn');
      return false;
    }
  },

  loadSave: () => {
    const data = loadSaveRaw();
    if (!data) return false;
    runtime.pos = { ...data.pos };
    runtime.yaw = data.yaw;
    runtime.pitch = data.pitch ?? 0;
    runtime.floor = data.floor;
    runtime.health = data.health ?? 100;
    runtime.battery = data.battery ?? 74;
    runtime.stamina = PLAYER.maxStamina;
    runtime.flashlightOn = data.flashlightOn ?? true;
    runtime.playing = true;
    runtime.enemy.active = false;
    set({
      inventory: data.inventory ?? {}, flags: data.flags ?? {},
      doors: { ...freshDoors(), ...(data.doors ?? {}) },
      readDocs: data.readDocs ?? [], collected: data.collected ?? [],
      triggeredEvents: data.triggeredEvents ?? [],
      objective: data.objective ?? 'find_entrance',
      playtime: data.playtime ?? 0,
      health: runtime.health, battery: runtime.battery, stamina: PLAYER.maxStamina,
      flashlightOn: runtime.flashlightOn,
      paused: false,
      settings: { ...get().settings, ...(data.settings ?? {}) },
      subtitle: 'You remember this place. You wish you did not.',
    });
    return true;
  },

  deleteSave: () => {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    set({ hasSave: false });
  },
  refreshSaveFlag: () => set({ hasSave: !!loadSaveRaw() }),

  pauseGame: () => {
    if (get().phase !== 'playing') return;
    get().saveNow(true);
    set({ phase: 'paused', paused: true });
  },
  resumeGame: () => set({ phase: 'playing', paused: false }),

  addItem: (item, count = 1) => {
    const inventory = { ...get().inventory };
    inventory[item] = (inventory[item] ?? 0) + count;
    set({ inventory });
    const def = ITEMS[item];
    if (def?.kind === 'battery') get().notify('+ Battery cell', 'item');
    else if (def) get().notify(`+ ${def.name}`, 'item');
  },
  removeItem: (item, count = 1) => {
    const inventory = { ...get().inventory };
    if ((inventory[item] ?? 0) < count) return false;
    inventory[item] -= count;
    if (inventory[item] <= 0) delete inventory[item];
    set({ inventory });
    return true;
  },
  hasItem: (item) => (get().inventory[item] ?? 0) > 0,

  setFlag: (flag, value = true) => {
    set({ flags: { ...get().flags, [flag]: value } });
    fireFlagEvents();
    get().updateDerivedObjective();
  },
  hasFlag: (flag) => !!get().flags[flag],

  setDoor: (id, open) => set({ doors: { ...get().doors, [id]: open } }),
  isDoorOpen: (id) => !!get().doors[id],
  toggleDoor: (id) => {
    const open = !get().doors[id];
    get().setDoor(id, open);
    return open;
  },

  readDoc: (id) => {
    const readDocs = get().readDocs.includes(id) ? get().readDocs : [...get().readDocs, id];
    set({ readDocs });
  },
  openDoc: (id) => {
    if (id) {
      get().readDoc(id);
      set({ phase: 'document', documentId: id, prevPhase: get().phase });
    } else {
      set({ phase: 'playing', documentId: null });
    }
  },
  openKeypad: (id) => {
    if (id) set({ phase: 'keypad', keypadId: id, keypadValue: '', prevPhase: get().phase });
    else set({ phase: 'playing', keypadId: null, keypadValue: '' });
  },
  pressKeypad: (digit) => {
    const v = get().keypadValue;
    if (digit === 'C') { set({ keypadValue: '' }); return; }
    if (digit === 'E') return;
    if (v.length >= 4) return;
    set({ keypadValue: v + digit });
  },
  clearKeypad: () => set({ keypadValue: '' }),

  notify: (text, kind = 'info') => {
    const id = notifSeq++;
    set({ notifications: [...get().notifications, { id, text, kind }].slice(-4) });
    setTimeout(() => {
      set({ notifications: get().notifications.filter((n) => n.id !== id) });
    }, 4800);
  },
  setSubtitle: (text) => set({ subtitle: text }),
  collect: (id) => set({ collected: [...get().collected, id] }),
  isCollected: (id) => get().collected.includes(id),

  syncRuntime: () => set({
    health: runtime.health, battery: runtime.battery, stamina: runtime.stamina,
    flashlightOn: runtime.flashlightOn,
  }),
  setHealth: (v) => { runtime.health = v; set({ health: v }); },
  damage: (v) => {
    runtime.health = Math.max(0, runtime.health - v);
    set({ health: runtime.health });
    if (runtime.health <= 0 && get().phase === 'playing') {
      runtime.playing = false;
      const deaths = get().deaths + 1;
      set({ phase: 'dead', deaths });
      get().saveNow(true);
    }
  },
  setBattery: (v) => { runtime.battery = v; set({ battery: v }); },
  setStamina: (v) => { runtime.stamina = v; set({ stamina: v }); },
  setFlashlight: (on) => { runtime.flashlightOn = on; set({ flashlightOn: on }); },

  markEvent: (id) => {
    if (!get().triggeredEvents.includes(id)) set({ triggeredEvents: [...get().triggeredEvents, id] });
  },
  hasEvent: (id) => get().triggeredEvents.includes(id),
  setShowDebug: (v) => { runtime.debug = v; set({ showDebug: v }); },
  setFps: (v) => { runtime.fps = v; set({ fps: v }); },

  setObjective: (id) => {
    if (get().objective === id) return;
    set({ objective: id });
    const o = OBJECTIVES[id];
    if (o) get().notify(o.text, 'info');
  },

  finishGame: () => {
    runtime.playing = false;
    set({ phase: 'ending', endingShown: true });
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    set({ hasSave: false });
  },

  setIsTouch: (v) => set({ isTouch: v }),
  cycleQuality: () => {
    const order: QualityPreset['id'][] = ['low', 'medium', 'high'];
    const cur = get().qualityOverride ?? get().settings.quality;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    set({ qualityOverride: next });
    get().notify(`Graphics: ${QUALITY[next].label}`, 'info');
  },
  addPlaytime: (dt) => {
    const t = get().playtime + dt;
    set({ playtime: t });
  },

  checkRoomTriggers: () => {
    const room = roomAt(runtime.floor, runtime.pos.x, runtime.pos.z);
    const id = room?.id ?? null;
    if (id === get().lastRoom) return;
    set({ lastRoom: id });
    if (!room) return;
    if (room.type !== 'outside' && !get().flags.entered_hospital) get().setFlag('entered_hospital', true);
    if (room.subtitle) get().setSubtitle(room.subtitle);
    // area-based horror events
    for (const ev of HORROR_EVENTS) {
      if (ev.floor !== runtime.floor) continue;
      if (ev.room && ev.room !== room.id) continue;
      if (ev.room && ev.room === room.id) {
        if (get().hasEvent(ev.id)) continue;
        get().markEvent(ev.id);
        window.dispatchEvent(new CustomEvent('ward:event', { detail: few(ev.id) }));
      }
    }
    get().updateDerivedObjective();
  },

  updateDerivedObjective: () => {
    const s = get();
    const has = (i: string) => (s.inventory[i] ?? 0) > 0;
    const f = s.flags;
    let next: string;

    if (s.objective === 'ending') return;
    if (f.escaped) next = 'ending';
    else if (f.evidence_complete && (has('key_master') || f.master_key)) next = 'escape';
    else if (f.valves_done) next = has('key_master') || f.blast_open ? 'escape' : 'find_keycard';
    else if (runtime.floor === -1) next = f.valves_done ? 'escape' : 'open_valves';
    else if (has('tape_1') && has('tape_2') && has('tape_3')) next = 'enter_basement';
    else if (has('tape_1') || has('tape_2') || has('tape_3')) next = 'collect_tapes';
    else if (runtime.floor === 2) next = 'collect_tapes';
    else if (f.code_lab) next = 'collect_tapes';
    else if (runtime.floor === 1) next = f.code_research ? 'enter_isolation' : 'find_keycard';
    else if (f.code_stair) next = 'search_first';
    else if (f.power_on) next = 'read_records';
    else if (has('fuse_main')) next = 'restore_power';
    else if (f.entered_hospital && !s.readDocs.includes('doc_letter')) next = 'find_reception';
    else if (s.objective === 'find_entrance' || s.objective === 'find_reception') {
      next = f.entered_hospital ? 'find_security' : 'find_entrance';
    } else next = 'find_security';

    if (next !== s.objective) get().setObjective(next);
  },
}));

function few(id: string) { return { id }; }

// helper selectors -----------------------------------------------------------
export const selectHealth = (s: GameState) => s.health;
export const selectBattery = (s: GameState) => s.battery;

export function difficultyTuning() {
  const d = useGame.getState().settings.difficulty;
  return DIFFICULTY[d] ?? DIFFICULTY.normal;
}

export function qualityPreset(): QualityPreset {
  const s = useGame.getState();
  return QUALITY[s.qualityOverride ?? s.settings.quality] ?? QUALITY.medium;
}

/** room lookup used by UI + audio */
export function currentRoomId() {
  return roomAt(runtime.floor, runtime.pos.x, runtime.pos.z)?.id ?? null;
}

export function lockedByLabel(lockedBy: string | null | undefined): string | null {
  if (!lockedBy) return null;
  if (lockedBy in ITEMS) return ITEMS[lockedBy].name;
  const map: Record<string, string> = {
    code_stair: '4-digit stairwell code',
    code_research: 'isolation stair code',
    code_lab: 'isolation hall code',
    power_on: 'mains power',
    evidence_complete: 'complete evidence set',
  };
  return map[lockedBy] ?? lockedBy;
}

export function doorDef(id: string) { return doorById(id); }
export function docDef(id: string) { return DOCS[id]; }
export { HORROR_EVENTS };
