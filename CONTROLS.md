# Controls

## Keyboard and mouse

| Action | Key |
| --- | --- |
| Walk | `W` `A` `S` `D` or the arrow keys |
| Look | mouse (click the view once to capture the pointer) |
| Sprint | `Shift` (drains breath; loud) |
| Kneel | `Ctrl` or `C` (slow, quiet, smaller silhouette) |
| Interact / use / read / take | `E` |
| Torch on/off | `F` |
| Fit a fresh battery cell | `R` |
| The pack (items, documents, case notes) | `I` or `Tab` |
| Close a document / leave a keypad | `E` or `Esc` |
| Pause menu | `Esc` |
| Debug overlay (level boxes, doors) | `F3` |
| Look up/down while paused | — (mouse look is released) |

Mouse buttons are not used for anything except capturing the pointer. There is no jump; the stairs are
autostepped.

### Keypad

While a keypad is open, type `0`–`9`, use `Backspace` to clear, `Enter` to submit, `Esc` to step back. The
four-digit code is written in the documents you find.

### Documents

Click anywhere outside the paper (or press `E` / `Esc`) to put it down. Every document you read is kept in the
pack under **Documents**.

## Touch

On a phone or tablet the game shows:

| Control | Where | What it does |
| --- | --- | --- |
| Thumb-stick | bottom left | move; push to the rim to run |
| Look pad | right half of the screen | drag to look |
| `E` | bottom right | interact |
| `F` | bottom right | torch |
| `⌄` | bottom right | kneel (hold) |
| `▦` | bottom right | open the pack |
| `II` | bottom right | pause |

Buttons are 62 px circles (52 px on short landscape screens) with safe-area padding for notched screens. The
HUD scales down, the key legend is hidden, and the thumb-stick shrinks a little on short screens. Quality
defaults to **Low** on coarse-pointer devices (no shadows, two dynamic lights, reduced resolution) and can be
raised in Settings.

In the Android build the game is locked to landscape, the system bars are hidden, the screen stays awake and
the hardware **back** button pauses the game (from the main menu, press it twice to leave). On a browser in
portrait you get a "turn the phone sideways" card — the game itself always runs in landscape.

**Batteries on touch:** there is no `R` key, so open the pack (`▦`) and press **Fit to torch** on a battery
cell. The button is disabled while the torch is already full.

## Settings that change how it feels

| Setting | Effect |
| --- | --- |
| Mouse sensitivity | 0.2–3.0× (touch look is multiplied by 1.35 on top) |
| Master / music / effects | independent buses; the music bus drives the drone and ambience |
| Quality | Low / Medium / High — resolution scale, shadows, shadow map size, dynamic light count, fog density, dust, texture anisotropy |
| Difficulty | Story / Normal / Nightmare — creature speed, damage, detection and hearing range, attack cooldown |
| Invert vertical look | flips vertical mouse (and touch) input |
| Head bob | turns the walk bob off |
| Show FPS | adds a counter under the floor name |
| Automatic quality | drops to Low once if the measured frame rate stays under 28 FPS |

Settings are stored in `localStorage` separately from the save, so they survive a new game.

## Debug keys

- **`F3`** — toggles the level debug overlay: every room rectangle on every storey, every door position and
  height, drawn as green lines. Useful when editing `src/data/level.ts`.

## On-screen prompts

The crosshair opens into a ring when something is in reach. The prompt under it names the action and the key
(`E`), and tells you when a door needs a key you do not have yet. Notifications from the world arrive at the
bottom right; target prompts sit at the centre; the objective and the floor name are top left and top right.
