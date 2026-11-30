/**
 * Core data types for the level graph, story and gameplay.
 * These types are deliberately serialisable (no classes / no enums) so the
 * level can be validated from Node (`npm run validate:level`).
 */

export type Vec2 = { x: number; z: number };
export type Vec3 = { x: number; y: number; z: number };
export type Rect = { x0: number; z0: number; x1: number; z1: number };

export type FloorId = -1 | 0 | 1 | 2;

export type RoomType =
  | 'corridor'
  | 'hall'
  | 'room'
  | 'ward'
  | 'stair'
  | 'tunnel'
  | 'outside';

export interface RoomDef {
  id: string;
  name: string;
  floor: FloorId;
  rect: Rect;
  type: RoomType;
  /** interior ceiling height in metres (defaults to 3.3) */
  ceiling?: number;
  /** floor plate is removed in these rects (stairwells) */
  floorHoles?: Rect[];
  /** ceiling slab is removed in these rects */
  ceilingHoles?: Rect[];
  /** ambience tint for the light pool */
  lightColor?: string;
  /** light fixtures placed automatically along the room */
  lampSpacing?: number;
  lampIntensity?: number;
  lampColor?: string;
  /** no automatic ceiling lamps (dark rooms) */
  dark?: boolean;
  /** volumes that block AI navigation (corridor modules, huge props) */
  avoid?: Rect[];
  /** fog density multiplier for the area */
  fog?: number;
  /** used by the AI to prefer/avoid rooms */
  safe?: boolean;
  /** optional flavour text shown on the HUD when entering */
  subtitle?: string;
}

export interface DoorDef {
  id: string;
  floor: FloorId;
  x: number;
  z: number;
  /** 'x' = opening spans along x (door sits in a north/south wall) */
  axis: 'x' | 'z';
  width: number;
  height?: number;
  kind?: 'single' | 'double' | 'gap' | 'gate' | 'exit';
  lockedBy?: string | null;
  label?: string;
  /** starts open (no collider, no lock interaction) */
  startsOpen?: boolean;
  /** hinge side, either -1 or 1 along the opening axis */
  hinge?: -1 | 1;
  /** door swings toward -1 or +1 on the perpendicular axis */
  swing?: -1 | 1;
  /** invisible barrier (e.g. blocked by debris) */
  sealed?: boolean;
}

export type ThingKind =
  | 'note'
  | 'battery'
  | 'key'
  | 'fuse'
  | 'tape'
  | 'keypad'
  | 'generator'
  | 'valve'
  | 'terminal'
  | 'fuseBox'
  | 'locker'
  | 'cabinet'
  | 'crate'
  | 'gurney'
  | 'desk'
  | 'chair'
  | 'shelf'
  | 'sink'
  | 'pipe'
  | 'barrel'
  | 'candelabra'
  | 'corpse'
  | 'web'
  | 'tombstone'
  | 'statue'
  | 'mausoleum'
  | 'tree'
  | 'fenceSection'
  | 'gate'
  | 'grave'
  | 'lightPole'
  | 'sign'
  | 'blood'
  | 'graffiti'
  /** a rigged creature shipped in the repo, used as a static set piece */
  | 'creature';

export interface ThingDef {
  id: string;
  kind: ThingKind;
  floor: FloorId;
  x: number;
  z: number;
  y?: number;
  rot?: number;
  scale?: number;
  /** item granted when picked up */
  item?: string;
  /** note document id */
  doc?: string;
  /** arbitrary payload (code, required flags ...) */
  data?: Record<string, string | number | boolean>;
  /** static decorative things still get a collider (large furniture) */
  collider?: boolean;
  /** which asset variant to use for GLB props */
  variant?: string;
}

export interface PropDef {
  /** GLB asset key from the manifest */
  asset: string;
  x: number;
  y?: number;
  z: number;
  rot?: number;
  scale?: number;
  floor: FloorId;
  tint?: string;
}

export interface NavLink {
  id: string;
  /** room ids connected vertically */
  from: string;
  to: string;
  fromFloor: FloorId;
  toFloor: FloorId;
  /** walk points from the lower room to the upper room (y absolute) */
  points: Vec3[];
}

export interface FloorDef {
  id: FloorId;
  name: string;
  y: number;
  rooms: RoomDef[];
  doors: DoorDef[];
  things: ThingDef[];
  props: PropDef[];
  links: NavLink[];
  /** ambient sound tag for the audio engine */
  ambience?: 'exterior' | 'interior' | 'ward' | 'lab' | 'basement' | 'morgue';
  fog?: number;
}

export interface StoryDoc {
  id: string;
  title: string;
  body: string;
  /** short line used in the notification toast */
  hint?: string;
}

export interface ObjectiveDef {
  id: string;
  text: string;
  hint?: string;
}

export interface GameItemDef {
  id: string;
  name: string;
  kind: 'key' | 'battery' | 'quest' | 'tool';
  icon?: string;
  description: string;
}

export interface TriggerDef {
  id: string;
  floor: FloorId;
  rect: Rect;
  once?: boolean;
  objective?: string;
  event?: string;
  doc?: string;
}

export interface WallSegment {
  id: string;
  axis: 'x' | 'z';
  /** constant coordinate of the wall line */
  coord: number;
  start: number;
  end: number;
  height: number;
  thickness: number;
  floor: FloorId;
  exterior: boolean;
  /** holes cut by doorways: [start, end, topOfHole] */
  holes: { start: number; end: number; top: number }[];
  roomA?: string;
  roomB?: string;
}
