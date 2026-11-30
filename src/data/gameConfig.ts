/** Global tuning constants. Everything gameplay-related lives here. */

export const GAME_TITLE = 'The Forgotten Ward';
export const GAME_SUBTITLE = "St. Aldric's Hospital · 1994";
export const SAVE_VERSION = 3;
export const SAVE_KEY = 'forgotten-ward-save-v3';
export const SETTINGS_KEY = 'forgotten-ward-settings-v3';

export const PLAYER = {
  height: 1.72,
  crouchHeight: 1.12,
  radius: 0.32,
  walkSpeed: 2.55,
  sprintSpeed: 4.55,
  crouchSpeed: 1.25,
  accel: 11,
  airControl: 0.3,
  gravity: 22,
  jumpSpeed: 0,
  maxStamina: 100,
  staminaDrain: 15,
  staminaRegen: 9,
  staminaSprintMin: 12,
  interactDistance: 2.7,
  stepDistance: 2.3,
  bobScale: 0.032,
  eyeHeight: 1.62,
};

export const FLASHLIGHT = {
  maxCharge: 100,
  drainPerSecond: 0.55,
  flickerThreshold: 22,
  deadThreshold: 1,
  batteryCharge: 55,
  intensity: 34,
  distance: 22,
  angle: 0.42,
  penumbra: 0.55,
  decay: 1.35,
};

export const ENEMY = {
  walkSpeed: 1.55,
  chaseSpeed: 3.55,
  searchSpeed: 2.0,
  detectRange: 17,
  detectFov: 0.62, // cos(half angle)
  hearingRange: { walk: 7.5, sprint: 15, crouch: 3.2 },
  attackRange: 1.5,
  attackCooldown: 1.7,
  damage: 34,
  loseSightTime: 5.5,
  searchTime: 9,
  cornerPeek: 2.2,
};

export const DIFFICULTY = {
  story: { label: 'Story', enemySpeed: 0.82, damage: 0.6, detection: 0.78, hearing: 0.75, attackCooldown: 2.2 },
  normal: { label: 'Normal', enemySpeed: 1, damage: 1, detection: 1, hearing: 1, attackCooldown: 1.7 },
  nightmare: { label: 'Nightmare', enemySpeed: 1.16, damage: 1.45, detection: 1.24, hearing: 1.3, attackCooldown: 1.25 },
} as const;

export type DifficultyId = keyof typeof DIFFICULTY;

export interface QualityPreset {
  id: 'low' | 'medium' | 'high';
  label: string;
  dpr: number;
  shadows: boolean;
  shadowMapSize: number;
  pointLights: number;
  fogDensity: number;
  dust: boolean;
  anisotropy: number;
  lampGlow: boolean;
}

export const QUALITY: Record<QualityPreset['id'], QualityPreset> = {
  low: { id: 'low', label: 'Low (mobile)', dpr: 1, shadows: false, shadowMapSize: 512, pointLights: 2, fogDensity: 1.25, dust: false, anisotropy: 1, lampGlow: false },
  medium: { id: 'medium', label: 'Medium', dpr: 1.4, shadows: true, shadowMapSize: 1024, pointLights: 4, fogDensity: 1.0, dust: true, anisotropy: 4, lampGlow: true },
  high: { id: 'high', label: 'High', dpr: 2, shadows: true, shadowMapSize: 2048, pointLights: 7, fogDensity: 0.9, dust: true, anisotropy: 8, lampGlow: true },
};

export const OBJECTIVE_ORDER = [
  'find_entrance',
  'find_reception',
  'find_security',
  'restore_power',
  'read_records',
  'unlock_stairs',
  'search_first',
  'find_keycard',
  'enter_isolation',
  'collect_tapes',
  'enter_basement',
  'open_valves',
  'escape',
] as const;

export type ObjectiveId = (typeof OBJECTIVE_ORDER)[number] | 'ending';
