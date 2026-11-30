# Asset inventory

Every 3D asset in this repository that could be shipped is listed here, together with what the build did to
it and where the game actually uses it. Nothing in the game world is a placeholder: there are no untextured
boxes standing in for a model that exists in the repository.

## Where the assets came from

| Source | Files | Notes |
| --- | --- | --- |
| `horror_corridor_1.glb`, `horror_corridor_3.glb`, `horror_corridor_4.glb` (repository root) | 3 | Large modular hospital interiors with embedded PBR textures. |
| `graveyard-haunted-nature-free-glb-fbx/GLB/` | 22 | "Graveyard & Haunted Nature" pack — tombstones, trees, fences, mausoleum, statues. |
| `horror-monsters-zombies-pack-glb-fbx/GLB/` | 13 | "Horror Monsters & Zombies" pack — rigged creatures, no animation clips. |

Both packs ship as GLB + FBX + preview renders and state in their `README.txt`: *"You may use these models in
personal and commercial projects. You may NOT resell or redistribute the raw model files, alone or in another
asset pack."* They are used here inside the same repository they were committed to — the game redistributes
the converted models as part of this project, not as an asset pack.

The original packs total roughly **145 MB** of glTF. The build ships **13.5 MB**.

## The conversion pipeline

`tools/build-assets.sh` (run with `npm run assets`) does three things with `gltf-transform`:

1. **`resize`** — corridor textures to 1024², graveyard props and creatures to 512².
2. **`optimize --compress meshopt --texture-compress webp`** — geometry compression and WebP textures.
   `@react-three/drei`'s `useGLTF(url, false, true)` enables the meshopt decoder, so no extra setup is needed
   in the app.
3. **Creature safety** — creatures are converted with `--flatten false --join false --simplify false
   --instance false` so their armatures and skin weights survive. (They have **no animation clips**; all
   creature motion in the game is procedural — see `src/game/Enemy.tsx`.)

Measured before → after:

| Model | Source | Shipped | Reduction |
| --- | --- | --- | --- |
| `horror_corridor_1.glb` | 5.4 MB | 784 KB | 85 % |
| `horror_corridor_3.glb` | 25.3 MB | 3.9 MB | 85 % |
| `horror_corridor_4.glb` | 9.4 MB | 2.3 MB | 76 % |
| graveyard props (21) | ~30 MB | 3.6 MB | 88 % |
| creatures (7) | ~60 MB | 2.5 MB | 96 % |

Converted files live in `public/assets/models/{corridor,props,creatures}` and are listed in
`src/data/assetManifest.ts` (`ASSETS`). Every entry has a `key`, a URL, a source group, measured bounds
(`size`), the model-space floor height (`floorY`) and a collider hint.

## Shipped models and where they are used

### Corridors (`public/assets/models/corridor/`)

| Key | File | Size | Used as |
| --- | --- | --- | --- |
| `corridor_1` | `horror_corridor_1.glb` | 784 KB | The reception core: a 4-way junction module with a side room, sunk by its measured floor plane (`floorY = 2.39`) at scale 0.5 and given a trimesh collider, in the middle of the ground-floor atrium. |
| `corridor_3` | `horror_corridor_3.glb` | 3.9 MB | The hospital silhouette seen from the cemetery: the multi-storey block, 62 m wide, placed beyond the north wall at `z = -46` at scale 0.115 with a hull mesh behind it so the player can never see its open back faces. No collider (unreachable). |
| `corridor_4` | `horror_corridor_4.glb` | 2.3 MB | The second-floor isolation hall module: an interior corridor block, `floorY = 1.41`, scaled 1.58 so its 1.88 m model interior becomes a 2.97 m storey that matches the level's 3.3 m ceiling line, rotated 90°, trimesh collider. |

### Graveyard props (`public/assets/models/props/`) — 21 files

All 21 are placed in the cemetery (`src/game/level/Cemetery.tsx`). Repeated pieces are drawn with
`<Instances>` so a hundred tombstones cost one draw call.

| Key | File | KB | Placement |
| --- | --- | --- | --- |
| `tombstone` | `stone_tombstone.glb` | 200 | 45 instanced headstones in a 7 × 9 field with a seeded random jitter. |
| `tombstone_celtic` | `celtic_cross_gravestone.glb` | 156 | 10 instanced Celtic crosses between the rows. |
| `cross` | `weathered_cross.glb` | 180 | 9 instanced wooden crosses on the west side, leaning. |
| `angel` | `angel_statue.glb` | 164 | Two statues: one 3.4 m at the path junction (with a hull collider), one 2.8 m at the far end. |
| `mausoleum` | `stone_mausoleum.glb` | 168 | 9 m family vault, west of the path, hull collider. |
| `monolith` | `cracked_stone_monolith.glb` | 136 | Two: a 3.4 m slab near the path, 3.8 m one on the east verge. |
| `stone_wall` | `stone_wall.glb` | 236 | Two 7.4 m sections flanking the cemetery gate. |
| `gate_ornate` | `ornate_iron_gate.glb` | 196 | The two 4.4 m gate leaves the player walks through (one carries a hull collider). |
| `gate_rusted` | `rusted_iron_gate.glb` | 188 | A rusted side gate on the east boundary. |
| `fence_iron` | `rusted_chain_link_fence.glb` | 236 | Perimeter posts around the whole graveyard. |
| `fence_weathered` | `weathered_wooden_fence.glb` | 272 | Four fence runs along the south boundary. |
| `fence_wood` | `wooden_fence.glb` | 144 | Seven rotting sections along the west verge. |
| `tree_barren`, `tree_birch`, `tree_willow`, `tree_autumn` | 4 files | 188–220 | Seven bare/dead trees framing the plot at 9–15 m tall. |
| `branch_shrub`, `branch_dead`, `stump` | 3 files | 164–228 | Undergrowth, fallen branches and a stump near the path. |
| `rock_pile`, `digging_pit` | 2 files | 180–224 | Two rock piles and a disturbed grave near the tunnel hatch. |

### Creatures (`public/assets/models/creatures/`) — 7 files

| Key | File | KB | Used as |
| --- | --- | --- | --- |
| `warden` | `bone_crawler_creature.glb` | 296 | **The Warden** — the game's hunter, scaled 2.15, with procedural leg/spine/head animation driven from its bone names. |
| `mummy` | `mummy_prop.glb` | 244 | The `corpse` prop used on gurneys, floors and the morgue slabs. |
| `crawler` | `horror_creature.glb` | 180 | Two uses: the apparition silhouettes, and a body lying in Cold Storage (`thb_creature_cold`). |
| `spider` | `skeletal_spider.glb` | 296 | A 0.75 m specimen fixed to the wall of the Restricted Laboratory at 2.35 m. |
| `patient_zombie` | `zombie_character_3.glb` | 232 | A patient standing in the Isolation Cells (`th2_creature_patient`), inspectable. |
| `demon_creature` | `demon_creature.glb` | 1.2 MB | The ECHO subject in the Experiment Hall (`thb_creature_subject`), 2.15 m tall. |
| `zombie_in_suit` | `zombie_in_suit.glb` | 216 KB | The researcher who never left his desk, Research Office (`th1_creature_suit`). |

All five static creatures are `creature` things: they load the shipped GLB, are scaled from their measured
bounds to a real height, cast shadows and can be inspected (their reading never moves).

## Rejected or unused source assets

| File | Reason |
| --- | --- |
| `VictorianStreet_Free_UnityPackage/VictorianIndustrialKit_Free.unitypackage` | The file in the repository is a **134-byte Git LFS pointer**; the real bytes are not present. There is no Unity runtime in this project. |
| `horror-monsters-zombies-pack-glb-fbx.zip` | Also a **134-byte LFS pointer** — no archive content. The extracted `GLB/` folder is used instead. |
| `freefire_new_gojo_coal_model.glb` | A stylised anime character from a mobile shooter; it would break the 1994 hospital art direction. Left untouched in the repository. |
| `horror-monsters-zombies-pack-glb-fbx/GLB/stylized_fantasy_creature.glb` | ~60 MB, stylised fantasy silhouette that clashes with the realistic ward; excluded for size and art direction. |
| `graveyard-haunted-nature-free-glb-fbx/GLB/daisy_patch.glb` | A bright flower patch that reads as cheerful daylight set dressing; not shipped. |
| `mummy.glb`, `three_headed_zombie.glb`, `two_headed_zombie.glb`, `zombie_character.glb`, `zombie_character_2.glb` | Rigged creature variants beyond what the level needs; not converted, to keep the download at 13.5 MB. |

No file was deleted from the repository. The original packs, FBX sources and previews are all still in place.

## Assets that are not files

Everything else in the world is generated at run time, deterministically, in code:

- **Materials** (`src/systems/materials.ts`) — wall plaster, hospital tile, concrete, ceiling panels, metal,
  rust, wood, door paint, glass, paper, fabric, blood and dirt, each painted into an `OffscreenCanvas` with
  value noise, blotches, streaks and grout lines, then uploaded as tiling `CanvasTexture`s with anisotropy
  from the quality preset. Nothing is downloaded.
- **Level geometry** (`src/systems/geo.ts`, `level/Level.tsx`) — walls, floors, ceilings, lintels and stairs are
  merged into a handful of draw calls per storey, with world-space UVs so tiling stays continuous across
  boxes cut by doorways.
- **Furniture and devices** (`src/game/level/Props.tsx`) — desks, chairs, lockers, shelves, crates, barrels,
  gurneys, sinks, the generator, fuse box, valves, keypad, terminal, lamps, blood decals, graffiti and signs,
  all built from primitives with the painted materials.
- **Audio** (`src/systems/AudioEngine.ts`) — wind, drips, HV hum, impacts, growls, footsteps, heartbeat,
  stingers and the drone, synthesised with Web Audio oscillators, filtered noise and HRTF panners. There are
  no `.mp3`/`.ogg` files in the project.
- **UI** (`src/styles.css`) — CSS gradients, repeating-radial noise for film grain and scanlines, no images.
