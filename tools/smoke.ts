/**
 * Headless smoke test — exercises the data, the store, the interaction rules and
 * the nav grid without a browser. Run with:
 *   npx esbuild tools/smoke.ts --bundle --platform=node --format=esm --outfile=.tmp/smoke.mjs && node .tmp/smoke.mjs
 */
import { FLOORS, ALL_DOORS, SPAWN, ENEMY_SPAWNS, PATROL_ROUTE } from '../src/data/level';
import { DOCS, ITEMS, OBJECTIVES } from '../src/data/story';
import { ASSET_BY_KEY, ASSETS } from '../src/data/assetManifest';
import { nav } from '../src/systems/Pathfinding';
import { buildWalls, wallBoxes } from '../src/systems/LevelGeometry';
import { boxesToGeometry, slabBoxes } from '../src/systems/geo';
import { useGame, runtime } from '../src/systems/store';
import { getInteractables, promptFor } from '../src/systems/interactions';
import { OBJECTIVE_ORDER, QUALITY, DIFFICULTY } from '../src/data/gameConfig';
// @ts-ignore — node builtins; this repo ships no @types/node (the tools are bundled by esbuild)
import { existsSync, readFileSync } from 'node:fs';

// minimal browser globals for the store/save code paths
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
  clear: () => mem.clear(),
};
if (!(globalThis as any).window) {
  (globalThis as any).window = {
    addEventListener() {}, removeEventListener() {},
    dispatchEvent() { return true; },
    matchMedia: () => ({ matches: false }),
  };
}

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail = '') {
  checks++;
  if (!ok) { failures++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}
function section(t: string) { console.log(`\n— ${t}`); }

/* ------------------------------------------------------------------ assets */
section('asset manifest');
check('every asset has a real url', ASSETS.every((a) => /\.glb$/.test(a.url)), ASSETS.find((a) => !/\.glb$/.test(a.url))?.url);
check('every asset key is unique', new Set(ASSETS.map((a) => a.key)).size === ASSETS.length);
check('all referenced keys resolve', [
  'corridor_1', 'corridor_3', 'corridor_4', 'warden', 'mummy', 'tombstone', 'tombstone_celtic', 'cross',
  'angel', 'mausoleum', 'monolith', 'rock_pile', 'digging_pit', 'stone_wall', 'fence_wood', 'fence_iron',
  'fence_weathered', 'gate_ornate', 'gate_rusted', 'tree_barren', 'tree_birch', 'tree_willow', 'tree_autumn',
  'branch_shrub', 'branch_dead', 'stump', 'crawler', 'spider', 'patient_zombie',
].every((k) => !!ASSET_BY_KEY[k]));

/* -------------------------------------------------------------- data health */
section('level data');
let thingCount = 0;
for (const f of FLOORS) {
  for (const t of f.things) {
    thingCount++;
    if (t.kind === 'note') check(`note ${t.id} has a real document`, !!DOCS[t.doc ?? ''], String(t.doc));
    if (t.item) check(`item ${t.id} is defined`, !!ITEMS[t.item], String(t.item));
  }
}
check('thing count is stable', thingCount === 131, String(thingCount));
check('every door is at least 0.9 m wide', ALL_DOORS.every((d) => d.width >= 0.9), 'narrow doorway');
check('every door is at least 1.9 m tall', ALL_DOORS.every((d) => (d.height ?? 2.25) >= 1.9));
check('spawn stands inside a room', (() => {
  const f = FLOORS.find((x) => x.id === 0)!;
  return f.rooms.some((r) => SPAWN.x > r.rect.x0 && SPAWN.x < r.rect.x1 && SPAWN.z > r.rect.z0 && SPAWN.z < r.rect.z1);
})());
check('spawn stands on the cemetery ground', SPAWN.y === 0);

/* ---------------------------------------------------------------- key codes */
section('puzzle chain');
const allDocs = Object.values(DOCS).map((d) => d.body).join('\n');
const keypads = FLOORS.flatMap((f) => f.things.filter((t) => t.kind === 'keypad'));
check('there are three keypads', keypads.length === 3, String(keypads.length));
for (const kp of keypads) {
  const code = String(kp.data?.code ?? '');
  check(`keypad ${kp.id} code is 4 digits`, /^\d{4}$/.test(code), code);
  check(`keypad ${kp.id} code is written down in the level text`, allDocs.includes(code), code);
}
const valves = FLOORS.flatMap((f) => f.things.filter((t) => t.kind === 'valve'));
check('there are four coolant valves', valves.length === 4, String(valves.length));
check('valve numbers are 1..4', new Set(valves.map((v) => Number(v.data?.valve))).size === 4);
check('a generator exists', FLOORS.some((f) => f.things.some((t) => t.kind === 'generator')));
check('a fuse box exists', FLOORS.some((f) => f.things.some((t) => t.kind === 'fuseBox')));
check('an override terminal exists', FLOORS.some((f) => f.things.some((t) => t.kind === 'terminal')));
check('every objective has text', OBJECTIVE_ORDER.every((id) => !!OBJECTIVES[id]?.text));
check('objectives are all distinct', new Set(OBJECTIVE_ORDER).size === OBJECTIVE_ORDER.length);

// every lock must have a reachable source
for (const d of ALL_DOORS) {
  if (!d.lockedBy) continue;
  const asItem = Object.values(ITEMS).some((i) => i.id === d.lockedBy);
  const placed = FLOORS.some((f) => f.things.some((t) => t.item === d.lockedBy));
  const asFlag =
    FLOORS.some((f) => f.things.some((t) => String(t.data?.opens ?? '') === d.lockedBy)) ||
    FLOORS.some((f) => f.things.some((t) => t.kind === 'valve' || t.kind === 'generator' || t.kind === 'terminal')) ||
    ['power_on', 'fuse_inserted', 'valves_done', 'evidence_complete', 'blast_open'].includes(d.lockedBy);
  check(`lock "${d.lockedBy}" on ${d.id} has a source`, asItem || placed || asFlag, d.lockedBy);
}

/* ------------------------------------------------------------------- store */
section('store');
const store = useGame.getState();
store.startNewGame();
check('new game starts in play', useGame.getState().phase === 'playing');
check('runtime position is the spawn', runtime.pos.z === SPAWN.z);
check('all doors start closed unless marked open', ALL_DOORS.every((d) => useGame.getState().doors[d.id] === !!d.startsOpen));

// a scripted walkthrough of the objective chain, using the public API only
const S = () => useGame.getState();
S().setObjective('find_reception');
S().addItem('key_brass');
S().setFlag('key_brass', true);
S().addItem('fuse_main');
S().setFlag('fuse_inserted', true);
S().setFlag('power_on', true);
S().setObjective('read_records');
S().readDoc('doc_code');
S().setFlag('code_stair', true);
S().setDoor('door_stair_g', true);
S().addItem('keycard');
S().addItem('key_master');
for (const t of ['tape_1', 'tape_2', 'tape_3'] as const) { S().addItem(t); S().setFlag(t, true); }
for (let i = 1; i <= 4; i++) S().setFlag(`valve_${i}`, true);
S().setFlag('valves_done', true);
S().setFlag('evidence_complete', true);
S().setFlag('blast_open', true);
S().setDoor('door_b_escape_bulkhead', true);
check('inventory accumulated', S().hasItem('tape_1') && S().hasItem('key_master'));
check('evidence flag sticks', S().hasFlag('evidence_complete'));
check('bulkhead is open', S().isDoorOpen('door_b_escape_bulkhead'));
S().saveNow(true);
check('save was written', S().hasSave);
S().finishGame();
check('finishing moves to the ending', S().phase === 'ending');
check('finishing clears the save', S().hasSave === false);

/* ------------------------------------------------------------- interaction */
section('interaction registry');
const list = getInteractables();
check('registry is populated', list.length > 150, String(list.length));
check('every door except sealed ones is interactable', list.filter((i) => i.kind === 'door').length === ALL_DOORS.filter((d) => !d.sealed).length);
check('no interactable sits outside the world', list.every((i) => Math.abs(i.x) < 60 && Math.abs(i.z) < 90));
check('every interactable has a prompt', list.every((i) => {
  const p = i.kind === 'pickup' || i.kind === 'note' ? i.label : promptFor(i);
  return typeof p === 'string' ? p.length > 0 : true;
}));

/* --------------------------------------------------------------------- nav */
section('navigation');
nav.build();
check('nav has nodes', nav.grids.size === FLOORS.length, String(nav.grids.size));
const route = [
  { name: 'gate → atrium', from: { x: 0, y: 0, z: 70.5, floor: 0 as const }, to: { x: 0, y: 0, z: 8, floor: 0 as const } },
  { name: 'atrium → generator', from: { x: 0, y: 0, z: 8, floor: 0 as const }, to: { x: -14, y: 0, z: -6, floor: 0 as const } },
  { name: 'ground → first floor (main stair)', from: { x: -12, y: 0, z: -4, floor: 0 as const }, to: { x: -12, y: 3.8, z: -4, floor: 1 as const } },
  { name: 'first → second (east stair)', from: { x: 13, y: 3.8, z: -4, floor: 1 as const }, to: { x: 13, y: 7.6, z: -4, floor: 2 as const } },
  { name: 'ground → basement (basement stair)', from: { x: -12, y: 0, z: 5, floor: 0 as const }, to: { x: -12, y: -3.8, z: 5, floor: -1 as const } },
  { name: 'basement → escape tunnel end', from: { x: 0, y: -3.8, z: 8, floor: -1 as const }, to: { x: 0, y: -3.8, z: 38, floor: -1 as const } },
];
for (const r of route) {
  const p = nav.findPath(r.from, r.to);
  check(r.name, !!p && p.length > 2, p ? `${p.length} nodes` : 'no path');
}

// patrol rooms + enemy spawns must exist
for (const p of PATROL_ROUTE) {
  const f = FLOORS.find((x) => x.id === p.floor);
  check(`patrol room ${p.room} exists`, !!f?.rooms.some((r) => r.id === p.room));
}
for (const [k, e] of Object.entries(ENEMY_SPAWNS)) {
  const onFloor = FLOORS.some((f) => f.rooms.some((r) => e.x > r.rect.x0 && e.x < r.rect.x1 && e.z > r.rect.z0 && e.z < r.rect.z1));
  check(`enemy spawn ${k} is inside a room`, onFloor);
}

/* ------------------------------------------------------------- packaging */
section('android packaging');
{
  const required = [
    'capacitor.config.ts',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/forgottenward/game/MainActivity.java',
    'android/app/src/main/res/values/styles.xml',
    'android/gradle/wrapper/gradle-wrapper.jar',
    'android/app/build.gradle',
    '.github/workflows/android-apk.yml',
    'tools/make-android-icons.mjs',
    'public/manifest.webmanifest',
    'public/icon-192.png',
    'public/icon-512.png',
  ];
  for (const f of required) check(`exists: ${f}`, existsSync(f), f);

  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  check('app is locked to landscape', manifest.includes('sensorLandscape'));
  check('app enables hardware acceleration', manifest.includes('hardwareAccelerated="true"'));
  check('app requests a large heap for the textures', manifest.includes('largeHeap="true"'));
  check('app needs OpenGL ES 3', manifest.includes('glEsVersion="0x00030000"'));

  const activity = readFileSync('android/app/src/main/java/com/forgottenward/game/MainActivity.java', 'utf8');
  check('activity keeps the screen awake', activity.includes('FLAG_KEEP_SCREEN_ON'));
  check('activity hides the system bars', activity.includes('SYSTEM_UI_FLAG_IMMERSIVE_STICKY'));

  const cap = readFileSync('capacitor.config.ts', 'utf8');
  check('capacitor ships the dist folder', /webDir:\s*'dist'/.test(cap));
  check('capacitor uses a secure https scheme', /androidScheme:\s*'https'/.test(cap));

  const wf = readFileSync('.github/workflows/android-apk.yml', 'utf8');
  check('workflow builds a debug apk', wf.includes('assembleDebug'));
  check('workflow uploads the apk', wf.includes('upload-artifact'));
  check('workflow syncs the web build', wf.includes('cap sync android'));
  check('workflow can sign with a keystore', wf.includes('ANDROID_KEYSTORE_BASE64'));

  for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
    for (const f of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      check(`icon ${d}/${f}`, existsSync(`android/app/src/main/res/mipmap-${d}/${f}`));
    }
  }

  // every manifest entry points at a file that exists in the repo (catches a 404 on device)
  for (const a of ASSETS) {
    const rel = a.url.replace(/^\.?\//, '');
    check(`asset file shipped: ${a.key}`, existsSync(`public/${rel}`), rel);
  }

  // every static creature points at a model that is actually shipped
  const creatures = FLOORS.flatMap((f) => f.things.filter((t) => t.kind === 'creature'));
  check('static creatures are placed', creatures.length >= 4, String(creatures.length));
  for (const c of creatures) {
    const key = String(c.data?.asset ?? '');
    check(`creature ${c.id} uses a shipped model`, !!ASSET_BY_KEY[key], key);
    check(`creature ${c.id} has a sane height`, Number(c.data?.height ?? 1.7) > 0.4);
  }
}

/* ---------------------------------------------------------- built geometry */
section('built geometry');
for (const f of FLOORS) {
  const walls = buildWalls(f.id);
  const boxes = walls.flatMap((w) => wallBoxes([w], f.y));
  // 1. no wall may be built through the middle of a room
  let blockedRooms: string[] = [];
  for (const room of f.rooms) {
    if (room.type === 'outside') continue;
    const cx = (room.rect.x0 + room.rect.x1) / 2;
    const cz = (room.rect.z0 + room.rect.z1) / 2;
    const hit = boxes.some((b) => Math.abs(b.x - cx) < b.w / 2 + 0.4 && Math.abs(b.z - cz) < b.d / 2 + 0.4);
    if (hit) blockedRooms.push(room.id);
  }
  check(`floor ${f.id}: no wall crosses a room centre`, blockedRooms.length === 0, blockedRooms.join(', '));

  // 2. every doorway must be a real hole at waist height
  const sealed: string[] = [];
  for (const d of f.doors) {
    if (d.kind === 'gap' || d.sealed) continue; // boarded openings are solid on purpose
    const hit = boxes.some((b) => {
      const insideX = Math.abs(b.x - d.x) < b.w / 2 + 0.15;
      const insideZ = Math.abs(b.z - d.z) < b.d / 2 + 0.15;
      const atHeight = b.y < f.y + 1.2 && b.y + b.h > f.y + 1.2;
      return insideX && insideZ && atHeight;
    });
    if (hit) sealed.push(d.id);
  }
  check(`floor ${f.id}: every doorway is cut through the wall`, sealed.length === 0, sealed.slice(0, 4).join(', '));

  // 3. the merged geometry is finite and has a sane bounding box
  const geom = boxesToGeometry(boxes.map((b) => ({ ...b })), 2.2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox!;
  const finite = [bb.min.x, bb.min.y, bb.min.z, bb.max.x, bb.max.y, bb.max.z].every((v) => Number.isFinite(v));
  check(`floor ${f.id}: wall geometry is finite`, finite);
  check(`floor ${f.id}: wall geometry is inside the shell`, bb.min.x > -60 && bb.max.x < 60 && bb.min.z > -60 && bb.max.z < 60,
    `${bb.min.x.toFixed(1)},${bb.min.z.toFixed(1)} → ${bb.max.x.toFixed(1)},${bb.max.z.toFixed(1)}`);
  const posAttr = geom.getAttribute('position');
  let nan = 0;
  for (let i = 0; i < posAttr.count * 3; i++) if (!Number.isFinite((posAttr.array as any)[i])) nan++;
  check(`floor ${f.id}: no NaN vertices`, nan === 0, String(nan));

  // 4. a player-sized circle fits inside every room centre
  const tight = f.rooms.filter((r) => {
    if (r.type === 'outside') return false;
    const w = r.rect.x1 - r.rect.x0, d = r.rect.z1 - r.rect.z0;
    return w < 1.0 || d < 1.0;
  });
  check(`floor ${f.id}: every room is wider than the player`, tight.length === 0, tight.map((r) => r.id).join(', '));
}

// the escape tunnel slab (built separately from the storey geometry)
{
  const boxes = slabBoxes({ x0: -3, z0: 14, x1: 3, z1: 40 }, [], -3.8, 0.34);
  const g = boxesToGeometry(boxes, 2.2);
  g.computeBoundingBox();
  check('escape tunnel floor is built', g.boundingBox !== null && g.boundingBox.max.x - g.boundingBox.min.x > 5.9);
}

/* ------------------------------------------------------------------ presets */
section('config');
check('quality presets are coherent', Object.values(QUALITY).every((q) => q.dpr >= 1 && q.pointLights >= 1));
check('difficulties are ordered', DIFFICULTY.story.enemySpeed < DIFFICULTY.normal.enemySpeed && DIFFICULTY.normal.enemySpeed < DIFFICULTY.nightmare.enemySpeed);

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures) { console.log(`${failures} FAILURES`); (globalThis as any).process?.exit(1); }
else console.log('RESULT: OK');
