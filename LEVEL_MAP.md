# Level map

The level is a single 3D graph: `src/data/level.ts` defines rooms as rectangles, doors as holes in the walls
between them, and things (props, pickups, puzzle devices) as points inside rooms. `src/systems/LevelGeometry.ts`
turns that into walls with real door openings, floor slabs with stair holes, and ceilings. The game never
teleports the player: every connection below is walkable geometry.

Run `npm run validate:level` at any time — it re-derives the whole building and fails if a room is
unreachable, a door is not on a wall, or a lock has no key.

```
rooms 45 · doors 83 · wall runs 207 · stairs 3 · reachable 45 · unreachable 0
```

## Coordinates

- Shell: `x ∈ [-20, 20]`, `z ∈ [-14, 14]`. The cemetery extends to `z = 78`.
- Ring corridor width: 3.6 m. Corridor ceilings 3.0 m, rooms 3.3 m, halls 3.6 m.
- Storey heights: 3.8 m. `y = 0` (ground), `3.8` (first), `7.6` (second), `-3.8` (basement).
- Doorways: 1.0–2.4 m wide, 2.25–2.5 m tall, cut through walls that are 0.26 m (interior) or 0.5 m (exterior) thick.

## At a glance

| Floor | `id` | `y` | Rooms | Doors | Things | Character |
| --- | --- | --- | --- | --- | --- | --- |
| Cemetery | — | 0 | 1 (outside) | 1 | graves | Open graveyard, rain, the gate, the tunnel hatch |
| Ground Floor — Reception | `0` | 0 | 14 | 24 | 42 | Atrium, theatre, ward 101, security, records, generator, two stairwells |
| First Floor — Research Wing | `1` | 3.8 | 12 | 22 | 32 | Laboratory, research office/hall, wards A/B, east stairwell, records |
| Second Floor — Isolation | `2` | 7.6 | 9 | 18 | 22 | Isolation hall, generator control, cells, restricted lab |
| Basement — Morgue Level | `-1` | -3.8 | 10 | 19 | 30 | Morgue, experiment hall, cold storage, tunnel junction, escape tunnel |

## Ground floor — Reception (`y = 0`)

```
z=-14   +--------------------------------------------------------------+
        | North Corridor                                        (ring_n_0)
z=-10.4 +--------------+-------------+--------------+-----------------+
        | Operating    | Patient     | Backup       | Main            |
        | Theatre      | Room 101    | Generator    | Stairwell       |
        | (-10..0)     | (0..10)     | (10..16.4)   | (-16.4..-10)    |
z=-4    +--------------+-------------+--------------+-----------------+
        | West Lobby   |  Reception Atrium  | Security   | Medical      |
        | (-16.4..-10) |  (-10..4)          | (4..10)    | Records      |
        |              |  [corridor_1 GLB]  |            | (10..16.4)   |
z=2     +--------------+--------------------+            |              |
        | Basement     |                    |            |              |
        | Stairwell    |                    |            |              |
z=10.4  +--------------+--------------------+------------+--------------+
        | South Corridor                                        (ring_s_0)
z=14    +----------------------------------------------------------[gate]---> CEMETERY
```

- **Reception Atrium** — the reception core: the `horror_corridor_1` module sits in the middle of it, with the
  brass key puzzle, the letter from Mira and four exits.
- **Security Office** — night-shift log, the **brass key**, the **ceramic fuse**.
- **Medical Records** — the maintenance slip with the stairwell code, the **morgue key**.
- **Backup Generator Room** — fuse box and generator; starting it is a two-step action (seat the fuse, then
  press start).
- **Main Stairwell / Basement Stairwell** — the two ground-floor stair heads.
- **West Lobby**, **Operating Theatre**, **Patient Room 101** — documents and set dressing.

## First floor — Research Wing (`y = 3.8`)

```
z=-14   +--------------------------------------------------------------+
        | North Corridor                                        (ring_n_1)
z=-10.4 +----------+----------+----------+------------+----------------+
        | Ward A   | Ward B   | East Stairwell        |                |
        | (-10..0) | (0..10)  | (10..16.4)            |                |
z=-4    +----------+----------+----------+------------+  Records Room  |
        | Laboratory   | Research Hall      |           |  (10..16.4)   |
        | (-16.4..0)   | (0..10)            |           |                |
z=3.6   +--------------+--------------------+           |                |
        | Research Office   |                            |                |
        | (-16.4..0)        |                            |                |
z=10.4  +-------------------+----------------------------+---------------+
        | South Corridor                                        (ring_s_1)
z=14    +----------------------------------------------------------------+
```

- **Research Office** — Vance's desk note with the isolation code, and the **research keycard**.
- **Laboratory / Research Hall** — ECHO documents, specimen jars, gurneys.
- **Records Room** — **Dictation Tape I**, plus the note that names it.
- **East Stairwell** — the only route up to isolation; its keypad (`8642`) is on the wall by the door.

## Second floor — Isolation (`y = 7.6`)

```
z=-14   +--------------------------------------------------------------+
        | North Corridor                                        (ring_n_2)
z=-10.4 +--------------+----------------------------+------------------+
        | Generator    | Isolation Hall             |                  |
        | Control      | (-10..10)                  |                  |
        | (-16.4..-10) |                            |                  |
z=-4    +--------------+                            | Restricted       |
        | Isolation    |                            | Laboratory       |
        | Cells        |  [corridor_4 GLB]          | (10..16.4)       |
        | (-16.4..-10) |                            |                  |
z=10.4  +--------------+----------------------------+------------------+
        | South Corridor                                        (ring_s_2)
z=14    +----------------------------------------------------------------+
```

- **Isolation Hall** — the module, **Dictation Tape II**, and the keypad (`4408`) that opens the restricted lab.
- **Restricted Laboratory** — the ECHO terminal, **Dictation Tape III**, and the specimen notes.
- **Generator Control** — needs the research keycard; the building's secondary breaker lives here.
- **Isolation Cells** — the cells document and the padded room.

## Basement — Morgue Level (`y = -3.8`)

```
z=-14   +--------------------------------------------------------------+
        | North Corridor                                       (ring_n_-1)
z=-10.4 +--------------+-------------------------+---------------------+
        | Morgue       | Experiment Hall         | Cold Storage        |
        | (-16.4..-10) | (-10..4)                | (4..16.4)           |
z=-4    +--------------+-------------------------+---------------------+
        | Basement     |                         | Tunnel Junction     |
        | Stairwell    |                         | (4..16.4)           |
z=2     +--------------+                         |                     |
        |              |                         |                     |
z=10.4  +--------------+-------------------------+---------------------+
        | South Corridor                                      (ring_s_-1)
z=14    +-------------------------------[blast door]-------------------+
                                       ESCAPE TUNNEL  (-3..3, 14..40)
                                       ribbed concrete, standing water
z=40                                   hatch → ending trigger at z > 36.5
```

- **Morgue** — the **master key**, the morgue document, drawers and slabs.
- **Experiment Hall** — valves 1 and 2, the old experiment console, ECHO remains.
- **Cold Storage** — drawers, the cold-storage document.
- **Tunnel Junction** — the **override terminal** (blast door), valve 4, the tunnel document.
- **Escape Tunnel** — a 26 m ribbed service tunnel sloping under the cemetery; walk to the ladder at the end
  to finish the game.

## The cemetery

- 45 instanced tombstones, 10 Celtic crosses, 9 wooden crosses, two angels, a mausoleum, a monolith, fences,
  gates, seven dead trees, undergrowth, rock piles and a dug grave, all from the repository's graveyard pack.
- The player spawns at `(0, 0, 70.5)` facing the hospital, walks through the ornate gate at `z = 64`, up the
  path, past the service hatch at `z = 39.4`, to the entrance door at `z = 14`.
- The old hospital block (`horror_corridor_3`) stands 30 m beyond the north wall as a silhouette.
- Moonlight is a shadow-casting directional light; interior lighting comes from the lantern pool.

## Stairs

| Stair | From → to | Lanes (x) | `z` entry → far | Rise |
| --- | --- | --- | --- | --- |
| `stair_main` | Ground (0) → First (1) | -15.9..-13.5 / -12.7..-10.3 | -5.2 → -9.6 | +3.8 m |
| `stair_east` | First (1) → Second (2) | 10.7..13.1 / 13.7..16.1 | -5.2 → -9.6 | +3.8 m |
| `stair_base` | Ground (0) → Basement (-1) | -15.9..-13.5 / -12.7..-10.3 | 3.4 → 7.8 | -3.8 m |

Each is two flights with a half landing, 9 steps per flight, 0.38 m autostep-friendly risers, railings, and a
matching hole punched in the floor above and the ceiling below. The nav grid has walk points for every stair,
so the creature uses them too.

## Locks, keys and codes

| Lock | Door(s) | Opens with | Where it comes from |
| --- | --- | --- | --- |
| `key_brass` | `door_security_records` | Brass Key | Security Office (ground), `th_key_brass` |
| `code_stair` | `door_stair_g` (ground), `door_stair_g_1_s` (first) | keypad code **3179** | `doc_code` maintenance slip, Medical Records |
| `key_morgue` | `door_entry_stairb` (ground), `door_b_morgue` (basement) | Morgue Key | Medical Records, `th_key_morgue` |
| `code_research` | `door_stair_e_1_e` (first) | keypad code **8642** | `doc_code2` and `doc_research`, Research Office |
| `keycard` | `door_gen_control_w` (second) | Research Keycard | Research Office (first), `th1_keycard` |
| `code_lab` | `door_restricted_iso` (second) | keypad code **4408** | `doc_ward` / `doc_restricted` |
| `power_on` | (lights, doors, the Warden) | ceramic fuse + generator start | `th_gen_fuse` in Security, `th_fusebox` / `th_generator` in the generator room |
| `valves_done` | (the blast door's pressure lock) | valves 1–4 | Experiment Hall (×2, ×1) and Tunnel Junction (×1) |
| `evidence_complete` | `door_b_escape_bulkhead` | three tapes + master key at the override terminal | tapes on floors 1, 2 and 2; master key in the Morgue |

## Key items

| Item | Room | Position | Needed for |
| --- | --- | --- | --- |
| Letter from Mira (`doc_letter`) | Atrium | (-7.2, 7.0) | Opens the objective chain |
| Brass Key | Security | (6.7, 3.9) | Medical Records |
| Ceramic Fuse | Security | (7.8, 9.2) | The generator |
| Night-shift log (`doc_nightshift`) | Security | (7.6, 3.3) | Hint: fuse + generator |
| Maintenance slip (`doc_code`) | Records | (12.5, 8.1) | Stairwell keypad 3179 |
| Morgue Key | Records | (14.9, 8.1) | Basement stairwell |
| Stairwell keypad | Ground, by the stair door | (-12.2, -3.72) | Main stair |
| Research keycard | Research Office | (-3.4, 9.0) | Generator Control (2nd) |
| Isolation stair keypad | First, by the east stair | (9.25, -6.2) | 8642 |
| Dictation Tape I | Records (first) | (12.2, 8.8) | Override terminal |
| Isolation keypad | Second, by the restricted lab | (10.35, 5.4) | 4408 |
| Dictation Tape II | Isolation Hall | (4.0, 8.6) | Override terminal |
| Dictation Tape III | Restricted Lab | (15.0, 0.4) | Override terminal |
| Master Key | Morgue | (-12.6, -9.0) | Override terminal |
| Valves 1–4 | Experiment Hall ×3, Tunnel Junction | — | Blast door pressure |
| Override terminal | Tunnel Junction | (15.2, 8.0) | Opens the blast door |

## Objective chain

The objective in the HUD is derived from the state, not a script
(`updateDerivedObjective` in `src/systems/store.ts`):

```
find_entrance → find_reception → find_security → restore_power → read_records →
unlock_stairs → search_first → find_keycard → enter_isolation → collect_tapes →
enter_basement → open_valves → escape → ending
```

Each step is a *state test* (a flag, an item, or the floor you are standing on), so doing things out of order
just re-orders the hints. Finishing the game removes the save and shows the epilogue.

## Events and set pieces

`HORROR_EVENTS` in `src/data/story.ts` defines 14 area- and flag-triggered events (apparitions, a slammed door,
a light dying, whispers, the power alarm, the valve release, the blast door). They are dispatched as
`ward:event` on `window` when you enter a room for the first time, and `ward:power` / `ward:valves` /
`ward:blast` by the puzzle devices. The scene reacts: silhouettes fade in at the edge of your torch beam,
audio stingers play, the drone changes, the lights come up.

## Where the Warden is

- Dormant until `power_on`, then it wakes when the power alarm fires.
- It spawns on the player's current floor in the room furthest from them, then patrols the ring corridors and
  the wards (`PATROL_ROUTE`).
- It hears footsteps (7.5 m walking, 15 m sprinting, 3.2 m kneeling), sees 17 m inside a 100° cone with line of
  sight through open doors only, and loses you after 5 s without sight.
