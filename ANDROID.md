# Android build (APK)

The game is a web app, so the Android version is the same build wrapped in a
[Capacitor](https://capacitorjs.com) shell. Everything ships **inside** the APK — the 31 glTF models,
the procedural textures, the synthesised audio — so the game runs with no network at all, on a plane, in a
basement, wherever the ward finds you.

- Package: `com.forgottenward.game` (debug builds: `com.forgottenward.game.debug`, so both can be installed)
- Minimum Android: **7.0** (API 24), target/compile SDK 35
- Orientation: locked to **landscape**
- Full-screen immersive, screen stays awake while playing, hardware back button is handled by the game
- GPU: needs OpenGL ES 3.0 (WebGL 2), which every device from ~2016 onwards has

---

## 1. Build the APK from GitHub (no Android tools needed)

The workflow lives in `.github/workflows/android-apk.yml`.

**Run it manually**

1. GitHub → **Actions** → **Android APK** → **Run workflow** (pick a branch, optionally type a version name).
2. When the run finishes, open it and download the artifact **`TheForgottenWard-apk-<version>`**.
3. Unzip it — inside is `TheForgottenWard-<version>-debug.apk`.

**Or make a release**

```bash
git tag v1.0.0
git push origin v1.0.0
```

The same workflow builds the APK and attaches it to a GitHub Release, with install notes.

Pushes to `main` also build a debug APK (artifact only, 30-day retention).

**What the workflow does:** Node 22 → JDK 21 → the runner's Android SDK 35 → `npm ci` → `npm run build` →
`npx cap sync android` → `./gradlew assembleDebug` (plus `assembleRelease` if signing secrets exist) →
**verify the APK** → upload artifact / release.

The verification step opens the APK it just built and fails the run unless the package id is
`com.forgottenward.game.debug`, the activity is orientation `6` (sensorLandscape), `index.html` uses *relative*
asset paths, and all 28 glTF models (including every creature) are inside `assets/public`. That is the cheap
version of "it installs and the ward is fully furnished"; a silent 404 in the WebView would fail the build
instead of showing an empty room.

The artifact is called `TheForgottenWard-apk-<version>` — `<version>` is `1.0.<run number>` for branch builds,
the tag without `v` for tags, or whatever you typed for a manual run.

### Optional: sign the release APK

Debug APKs install fine; a signed release APK is what you want for sharing. Create a keystore once:

```bash
keytool -genkey -v -keystore ward-release.jks -alias ward \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 ward-release.jks > ward-release.b64
```

Then add four repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | contents of `ward-release.b64` |
| `ANDROID_KEYSTORE_PASSWORD` | the store password you chose |
| `ANDROID_KEY_ALIAS` | `ward` |
| `ANDROID_KEY_PASSWORD` | the key password |

With those present the workflow also produces `TheForgottenWard-<version>-release.apk`, signed and
installable on any device. Keep the keystore: updates must be signed with the same key.

---

## 2. Build locally

Requirements: Node 20+, JDK 21, Android SDK 35 (`platforms;android-35`, `build-tools;35.0.0`), and
`ANDROID_HOME` pointing at it.

```bash
npm ci
npm run build            # web build → dist/
npx cap sync android     # copy dist/ + plugins into the Android project
cd android
./gradlew assembleDebug  # → app/build/outputs/apk/debug/app-debug.apk
```

Convenience scripts:

| Script | What it does |
| --- | --- |
| `npm run android:sync` | `npm run build && npx cap sync android` |
| `npm run android:open` | opens the project in Android Studio |
| `npm run icons` | regenerates the launcher icons + PWA icons |

Version override:

```bash
./gradlew assembleRelease -PversionName=1.0.3 -PversionCode=13
```

---

## 3. Install on the phone

Copy the APK over (USB, Drive, Telegram — anything) and tap it. Android will ask you to allow installs from
that app the first time (Settings ▸ *Install unknown apps*). Debug and release builds have different package
ids, so you can keep both.

The launcher icon is the bone cross with the blood drip; the app is called **The Forgotten Ward**.

---

## 4. Playing on the phone

| Control | Where |
| --- | --- |
| Move | thumb-stick, bottom left — push to the rim to run |
| Look | drag anywhere on the right half of the screen |
| `E` | interact / open / read / take |
| `F` | torch on/off |
| `⌄` | kneel (hold) |
| `▦` | pack — items, documents, case notes; this is also where batteries are fitted |
| `II` | pause (saves) |

The back button pauses the game; on the main menu it asks you to press twice to leave.

Quality defaults to **Low** on phones (no shadows, two dynamic lights, 1× resolution scale) and can be raised
in Settings. If a device still struggles, the auto-quality guard drops it back. Settings and saves live in the
app's own storage and survive updates.

---

## 5. What is different from the browser build

Nothing gameplay-wise. The wrapper only adds:

- immersive full-screen + landscape lock (`MainActivity`, `AndroidManifest.xml`)
- keep-screen-on while the ward is open (`FLAG_KEEP_SCREEN_ON`, plus the Web Audio/Web Lock path in JS)
- hardware back button → pause / close / leave (`src/systems/platform.ts`)
- an activity lifecycle hook that pauses the game and saves when you switch apps
- launcher icons and a dark splash screen (`tools/make-android-icons.mjs` writes the PNGs)
- `largeHeap` so the texture set fits comfortably on mid-range devices

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| White or black screen after the splash | The device needs WebGL 2 / OpenGL ES 3.0. Try Settings ▸ Low quality; if it still fails the in-game error card names the reason. |
| Gradle fails with *Unsupported class file major version* | Use JDK 21 (the workflow does). |
| `SDK location not found` | Set `ANDROID_HOME`, or create `android/local.properties` with `sdk.dir=/path/to/sdk`. |
| APK installs but the launcher shows the old icon | Uninstall the previous build first; both debug and release icons are regenerated by `npm run icons`. |
| Want console logs from the phone | Enable `android:debuggable` (debug build already is) and open `chrome://inspect` on a desktop Chrome. |

## 7. Files that matter

```
capacitor.config.ts                              wrapper config (appId, webDir, scheme)
android/app/src/main/AndroidManifest.xml         landscape, fullscreen, permissions
android/app/src/main/java/.../MainActivity.java  immersive mode + keep screen on
android/app/src/main/res/values/styles.xml       no action bar, dark splash
android/app/src/main/res/mipmap-*/               generated launcher icons
.github/workflows/android-apk.yml                the APK build
tools/make-android-icons.mjs                     icon generator (no image tooling needed)
src/systems/platform.ts                          native detection, back button, wake lock
```

The Android project is a normal Capacitor project: `android/app/src/main/assets/public` is the copied web
build and is regenerated by `npx cap sync android` (it is intentionally not in git).
