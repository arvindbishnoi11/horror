# Development

## Requirements

- Node 20+ (22 tested) and npm.
- A WebGL 2 browser: Chrome / Edge 111+, Firefox 115+, Safari 16.4+.

```
npm install
npm run dev        # vite dev server on 0.0.0.0:5173
npm run build      # tsc --noEmit + vite build → dist/
npm run preview    # serve dist/ on 0.0.0.0:4173
```

`vite.config.ts` sets `allowedHosts: true` and `cors: true` so the dev server works behind the sandbox preview
proxy, and `base: './'` so `dist/` can be served from any subpath.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server. |
| `npm run build` | Type-check with `tsc --noEmit`, then production build. |
| `npm run typecheck` | `tsc --noEmit` only. |
| `npm run validate:level` | Bundles `tools/validate-level.ts` with esbuild and runs it against the real level data. |
| `npm run smoke` | 111 headless checks: assets, data integrity, every lock has a source, store/objective chain, interaction registry, and A* paths across all four floors. |
| `npm run smoke:ui` | Mounts every screen in jsdom (via `react-dom/client` + `act`) and catches render/effect errors. |
| `npm run verify` | typecheck → validator → both smoke suites → production build. |
| `npm run assets` | Re-converts the repository's glTF packs into `public/assets/models` (needs `gltf-transform` on PATH). |
| `npm run icons` | Regenerates the Android launcher icons and the PWA icons (`tools/make-android-icons.mjs`). |
| `npm run android:sync` | Web build + `npx cap sync android`. |
| `npm run android:open` | Opens the Android project in Android Studio. |

The two smoke suites exist because this project must not ship untested claims: the browser sandbox used to
build it could not run WebGL, so everything that can be verified headlessly is verified headlessly, and the
3D scene is verified in a real browser.

## Architecture

```
src/
  data/
    types.ts          WallSegment, RoomDef, DoorDef, ThingDef, PropDef, StairDef, NavLink, FloorDef…
    level.ts          the level: rooms, doors, things, props, stairs, nav links, spawn, patrol, enemy spawns
    gameConfig.ts     tuning: player, flashlight, enemy, difficulty, quality presets, objective order
    story.ts          DOCS (22 documents), ITEMS, OBJECTIVES, HORROR_EVENTS (14), ENDING_TEXT
    assetManifest.ts  ASSETS (31 shipped models with measured bounds), PRELOAD_KEYS, REJECTED_ASSETS
  systems/
    LevelGeometry.ts  rooms → walls (with door holes), floor/ceiling holes, slab boxes, roomAt, segmentBlocked
    LevelValidator.ts graph/BFS validation, lock reachability, door-on-wall checks
    geo.ts            boxesToGeometry (merged, world-space UVs), slabBoxes (rect minus holes)
    materials.ts      procedurally painted materials, one singleton
    Pathfinding.ts    multi-floor nav grid with portals and A*
    AudioEngine.ts    procedural Web Audio engine (ambience, footsteps, growls, heartbeat, stingers)
    store.ts          zustand state + `runtime` (mutable per-frame values) + saves
    interactions.ts   interactable registry, view-cone targeting, all puzzle logic
    input.ts          keyboard/mouse/pointer-lock/touch state
  game/
    GameCanvas.tsx    <Canvas>, <Physics>, world systems, debug overlay
    Player.tsx        Rapier kinematic controller, camera, torch, interactions, autosave
    Enemy.tsx         the Warden: AI state machine, nav following, procedural bone animation
    level/Level.tsx   storey geometry, doors, stairs, lamps, escape tunnel, static trimesh colliders
    level/Props.tsx   procedural furniture, pickups, puzzle devices, decals, colliders
    level/Cemetery.tsx, CorridorModules.tsx, Lighting.tsx
  ui/                 HUD, screens, touch controls
tools/                build-assets.sh, validate-level.ts, smoke.ts, smoke-dom.tsx
```

### State model

- **`useGame` (zustand)** holds what the UI reacts to: phase, objective, inventory, flags, doors, read
  documents, notifications, settings, health/battery/stamina mirrors, save metadata.
- **`runtime` (plain object)** holds per-frame values: position, yaw/pitch, floor, speed, noise, the current
  interaction target, enemy state, fps. Writing to it does not re-render React.
- The HUD polls `runtime` on short intervals (100–150 ms) for prompts and the crosshair, and subscribes to the
  store for bars, notifications and objectives. The game loop therefore never re-renders the tree.

### Frame order

`Player.useFrame` reads input → moves the kinematic capsule with Rapier's character controller → updates
`runtime` → camera → torch → interaction target → audio listener → autosave → heartbeat. `Enemy.useFrame`
perceives, paths, moves and attacks. `WorldSystems.useFrame` runs ambience, room triggers, objective
derivation, the escape check and the silhouette effect. `Lighting.useFrame` reassigns the dynamic light pool.

### Collision

- Walls, floors, ceilings, stairs, tunnel and the corridor modules: **static trimesh colliders** created once per
  storey on an empty fixed rigid body (`world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices))`).
- Doors: thin cuboid colliders that are disabled as soon as the leaf swings open.
- Furniture and puzzle devices: cuboid colliders from the `SIZES` table in `Props.tsx`.
- The player is a `kinematicPosition` capsule (`halfHeight 0.52`, `radius 0.32`) moved by
  `KinematicCharacterController` with autostep 0.38 m, snap-to-ground 0.5 m and a 52° max slope.
- Physics is paused whenever the game is not in the `playing` phase.

### Level editing

Add a room, then a door, then things — all in `src/data/level.ts`:

```ts
{ id: 'storage', name: 'Storage', floor: 1, rect: r(10, 4, 16.4, 10.4), type: 'room', ceiling: 3.3 },
{ id: 'door_storage_w', floor: 1, x: 10, z: 7, axis: 'z', width: 1.2, height: 2.25 },
{ id: 'th1_crate', kind: 'crate', floor: 1, x: 13, z: 7, rot: 0.4, collider: true },
```

Rules the validator enforces:

1. rooms on one floor may not overlap;
2. every door must sit on the boundary between two rooms or on the exterior shell, with a matching wall run;
3. doors need `axis` (`'x'` = the wall runs along x) and `width`;
4. every room must be reachable from the spawn, through doors whose `lockedBy` flag/item is obtainable before
   the door is needed;
5. stairs need matching floor holes (`stairHole`) and a nav link.

Every door automatically becomes interactable, and every non-passive thing becomes an inspectable object — no
extra registration is required. Locks resolve through `lockedBy`, which is checked against both `flags` and
`inventory`; `lockedByLabel()` turns the id into readable text for the prompt.

### Adding a document, item or event

- Documents: add to `DOCS` in `src/data/story.ts`, then attach `doc: 'doc_id'` to a `note` thing.
- Items: add to `ITEMS`, then attach `item: 'item_id'` to a `key`/`fuse`/`tape`/`battery` thing.
- Events: add to `HORROR_EVENTS` with a `floor` and optional `room`/flag condition; `checkRoomTriggers` fires
  them once as `window.dispatchEvent(new CustomEvent('ward:event', { detail: { id } }))`.

### Assets

`npm run assets` re-runs `tools/build-assets.sh` (gltf-transform: resize → meshopt + WebP; creatures keep their
armatures). Add the new file to `ASSETS` in `assetManifest.ts` with its measured `size`/`floorY` so the loader
can align it with the level. All assets are preloaded during the loading screen; add anything the first frame
needs to `PRELOAD_KEYS` (or give it `preload: true`).

## Performance notes

- One merged geometry per material per storey (walls, floors, ceilings) instead of thousands of meshes.
- Repeated graveyard props are `<Instances>`; corridor modules and static props are single meshes.
- A pool of `quality.pointLights` lights follows the player and is reassigned every 0.45 s to the nearest
  fixtures — the level can have hundreds of lamps without hundreds of lights.
- Shadows are only cast by the torch, the moon and the walls.
- Textures are painted once, at load, with anisotropy from the quality preset.
- The quality preset scales `dpr`, shadow map size, light count, fog and dust. Auto-quality drops to Low once
  if the frame rate stays below 28 FPS.
- The nav grid is built once (lazily) on the first frame.

## Android

`capacitor.config.ts` + `android/` wrap the web build in a Capacitor shell (package
`com.forgottenward.game`, min SDK 24, landscape, immersive). The CI workflow
`.github/workflows/android-apk.yml` builds `app-debug.apk` (and a signed release APK when keystore secrets are
present) on manual dispatch, on `main` pushes and on `v*` tags. `src/systems/platform.ts` holds the native
glue: back button, app-state saves, wake lock and WebGL context-loss recovery. `android/app/src/main/assets/public`
is the copied web build and is regenerated by `npx cap sync android` — do not edit it, and do not commit it.
Details and troubleshooting: [ANDROID.md](ANDROID.md).

## Deployment (Cloudflare Pages)

Everything is static; there is no server.

- Build command: `npm run build`
- Output directory: `dist`
- Node: 20 or newer
- `public/_headers` sets long-lived immutable caching for hashed assets, no-cache for `index.html` and
  `favicon.svg`, and basic security headers (`nosniff`, `frame-ancestors`, referrer policy).
- `public/_redirects` falls back to `index.html` so a deep link never 404s.
- `wrangler.toml` pins `pages_build_output_dir = "dist"` for `wrangler pages deploy`.

The same `dist/` works on any static host (S3, Netlify, GitHub Pages, nginx).

## Known limits

- The creatures ship **without animation clips**; every creature motion is procedural (bone rotations driven by
  a walk phase). A hand-authored animation set would be an improvement, not a fix.
- WebGL 2 is required. There is no 2D fallback (the in-game card explains it instead of showing a black screen).
- The Warden is one creature. The level, AI and renderer support more, but a second hunter would need its own
  spawn/route design.
- Saves are per-browser (`localStorage`, key `forgotten-ward.save.v1`).
