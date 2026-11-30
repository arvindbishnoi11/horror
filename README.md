# The Forgotten Ward

A first-person survival horror game that runs in the browser. St. Aldric's Hospital closed in 1989 — the
lights in the east wing are still on. You are Alex Renn, looking for your sister Mira, who was never
admitted and never discharged.

Four connected storeys, a cemetery, a generator that must be brought back to life, a creature that hunts
by sound and sight, five interlocking puzzles and one tunnel out. Everything is built on the assets that
already live in this repository — converted, optimised and placed by hand, never replaced with grey boxes.

```
npm install
npm run dev          # http://localhost:5173
npm run build        # production build in dist/
npm run preview      # serve the production build

npm run android:sync # web build + copy into the Android project
```

Open it in Chrome, Edge, Firefox or Safari (desktop or phone). Click once to capture the mouse.

**On Android there is an APK.** The game is wrapped with Capacitor, so the same build runs offline inside an
Android app with touch controls, landscape lock and the back button wired up. A GitHub Action builds it:
*Actions ▸ Android APK ▸ Run workflow*, or push a `v*` tag to get a signed APK on the release. Full
instructions: [ANDROID.md](ANDROID.md).

---

## What is in the game

**The building.** A hand-authored level graph of 45 rooms, 83 doors, 207 wall runs and 3 stairwells,
spanning four floors — ground reception, first-floor research wing, second-floor isolation, and the
basement morgue level. Rooms are cut from the same wall network, so every doorway is a real hole in a
real wall and the floor slabs, ceilings and stairs line up with them. `npm run validate:level` proves the
graph is watertight (every room reachable, every door on a wall, every lock unlockable).

**Movement and light.** A Rapier kinematic character controller: walk, sprint with stamina, kneel, stairs
with autostep and snap-to-ground, head bob, footstep audio per surface (tile, concrete, metal, dirt). The
torch is a real shadow-casting spotlight with a view-model, sway, flicker when the cell runs low, and
finite battery. Spare cells are scattered through the wards; `R` swaps one in.

**The Warden.** A rigged `bone_crawler_creature` with a hand-written procedural walker: it patrols on the
multi-floor nav grid, investigates noises, chases what it can see, searches where it last saw you, and
attacks in range. Line of sight is computed against the actual wall segments, so closing a door really
does break the chase. Detection is easier while your torch is on. Its heartbeat drives the audio and the
HUD.

**Puzzles and progression.** Five stages that gate each other:

1. the **stairwell keypad** (code written on a maintenance slip),
2. the **backup generator** (needs a ceramic fuse, then a manual start),
3. the **brass key → records → morgue key** chain,
4. the **research keycard → isolation stair keypad → restricted lab keypad** chain,
5. the **coolant valve puzzle** and the **override terminal** (three dictation tapes + the master key).

Progress is tracked in flags, not scripts, so the objective text, the lights, the creature and the events
all react to how far you are.

**Presentation.** Procedurally painted wall/tile/concrete/rust/wood/blood materials, a pool of dynamic
lanterns that follows you between rooms, floor-by-floor fog, dust motes, film grain, scanlines, a vignette
that tightens as your health drops, and a completely synthesised score and soundscape (Web Audio: wind,
drips, HV hum, distant impacts, HRTF-panned footsteps and breathing). No audio files to download.

**Every model.** All seven creatures and 21 graveyard props are used: the Warden hunts you, the mummies are
corpses, and the patient, the researcher, the ECHO subject, the crawler and the spider are set pieces you can
walk up to and inspect — six rigged creatures that would otherwise never leave the repository.

**Every screen.** Loading screen with real asset progress, main menu, how-to-play, settings (sensitivity,
volumes, quality, difficulty, invert-Y, head bob, FPS, auto-quality), pause menu with save, inventory with
items, read documents and case notes, document reader, keypad, death screen, ending and credits.

**Saves.** Versioned JSON in `localStorage`, autosaved every 25 s, on floor change, on pause and when the
tab is hidden. The save records position, floor, look direction, health, battery, inventory, flags, door
states, documents read, objective, difficulty, settings, collected props and fired events.

**Phones and the APK.** A thumb-stick, a drag-to-look pad and five labelled action buttons appear on
coarse-pointer devices; quality drops to Low automatically; batteries can be fitted from the pack (no `R` key
needed); the display is kept awake, the back button pauses, and the app saves when it goes to the background.
The Android build is fully offline. Nothing is desktop-only except the debug overlay.

---

## Controls (short version)

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Move | `W` `A` `S` `D` | left thumb-stick |
| Look | mouse | drag on the right half |
| Sprint | `Shift` | push the stick to the rim |
| Kneel | `Ctrl` / `C` | ⌄ button |
| Interact | `E` | E button |
| Torch | `F` | F button |
| Battery | `R` | — (in the pack) |
| Pack | `I` / `Tab` | ▦ button |
| Pause | `Esc` | II button |

Full list: [CONTROLS.md](CONTROLS.md).

---

## Repository layout

```
src/
  data/         level graph, tuning constants, asset manifest, story/docs/objectives
  systems/      geometry builder, materials, audio engine, nav grid, store, interactions, input
  game/         R3F scene: Player, Enemy, level/ (geometry, props, cemetery, lighting)
  ui/           HUD, screens (menus, pack, reader, keypad), touch controls
  App.tsx       boot, loading, routing between the 3D scene and the UI
tools/          asset pipeline, level validator, headless tests, icon generator
public/assets/  the converted glTF models actually shipped
android/        Capacitor Android project (generated web assets are git-ignored)
.github/        the APK build workflow
```

## Verification

```
npm run typecheck     # tsc --noEmit
npm run validate:level# graph, geometry and lock integrity
npm run smoke         # 111 headless data/store/nav checks
npm run smoke:ui      # mounts every screen in jsdom
npm run verify        # all of the above + production build
```

The level validator and both smoke suites are part of the repository; they run against the same modules
the game uses.

## Documentation

- [ANDROID.md](ANDROID.md) — build the APK from GitHub Actions or locally, signing, phone controls.
- [LEVEL_MAP.md](LEVEL_MAP.md) — every room, door, lock, key item, stair and the full progression chain.
- [ASSET_INVENTORY.md](ASSET_INVENTORY.md) — every model in the repository: converted, used, or rejected and why.
- [CONTROLS.md](CONTROLS.md) — keyboard, mouse, touch and debug keys.
- [DEVELOPMENT.md](DEVELOPMENT.md) — architecture, state model, how to add a room, performance, deployment.

## Licensing

The glTF models come from the asset packs already committed to this repository and remain under their
original licences; they are redistributed here only as part of that same repository. All code, level data,
procedural textures and synthesised audio were written for this project.
