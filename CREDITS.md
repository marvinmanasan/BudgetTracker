# Credits and third-party notices

Bulsa's own code is under the [MIT License](LICENSE). Third-party parts keep their own licenses. Nothing in Bulsa is paid, cracked or copied from a commercial product. Every package listed here is free, open-source software.

The app also shows this information in **Settings → Credits and Licenses**. It is built from `src/constants/licenses.json`, which lists the exact packages inside the Android bundle. See "Keeping this up to date" below.

## Made for Bulsa

| Item | Files | Origin | License |
|---|---|---|---|
| Interaction sounds (saved, could not save) | `assets/sounds/success.wav`, `assets/sounds/error.wav` | Generated from math by `scripts/generate-sounds.cjs` (sine tones with a soft fade). No recordings, samples or sound libraries were used. | MIT (this project) |
| App icon, adaptive icon, monochrome icon | `assets/images/bulsa-*.png` | Original pocket shape drawn in Figma for Bulsa (see the 2026-11-12 licence audit). | MIT (this project) |
| Tab icons (Overview, Wallets, Budgets, Activity) | `assets/icons/*.png`, `*.svg` | Made for Bulsa by Codex, the AI coding assistant used on this project, and exported from Figma. They use simple, common shapes (house, wallet, calendar, list). The project owner confirmed this on 2026-12-15 and chose to keep them. | MIT (this project) |

## Open-source software in the app

JavaScript packages in the Android bundle (54 on 2026-12-15): 51 MIT, 2 ISC, 1 MIT AND Apache-2.0. The full list, with versions and copyright lines, is in `src/constants/licenses.json` and on the in-app screen.

Main parts:

| Part | License | Copyright |
|---|---|---|
| React, React Native (with the Hermes engine on Android) | MIT | Meta Platforms, Inc. and affiliates |
| Expo SDK modules (`expo`, `expo-router`, `expo-sqlite`, `expo-audio`, `expo-haptics`, `expo-symbols` and others) | MIT | 650 Industries, Inc. (Expo) |
| React Native Reanimated, Screens, Worklets | MIT | Software Mansion (the Worklets licence file says "Copyright (c) 2024 nobody"; shown as written) |
| React Native Safe Area Context | MIT | Th3rd Wave |
| Material Symbols font (icons on Android), via `@expo-google-fonts/material-symbols` | Apache-2.0 (font), MIT (package code) | Google LLC (font); Expo (package) |

**Native Android libraries.** The APK also contains Android libraries that React Native and Expo bring in. Examples are AndroidX, Kotlin and Jetpack Media3, which `expo-audio` uses for playback. They are mostly under Apache-2.0 or MIT. A JavaScript source map does not list them. Before a public release, generate a full native list from a release build. Android Studio's dependency report or a licence plugin can do this.

**Apple platforms.** On iOS, `expo-symbols` draws Apple's SF Symbols, which Apple's own terms cover. No SF Symbols artwork is copied into this repository.

## Not shipped

These starter files from the official Expo template (`expo-template-default`, 0BSD) are still in the repository. No app code imports them, so they are not in the app bundle:

- `src/components/app-tabs*.tsx`, `web-badge.tsx` and `animated-icon*.tsx`
- `assets/images/expo-*`, `react-logo*`, `logo-glow.png`, `tabIcons/` and `android-icon-*`

## Keeping this up to date

After adding, removing or updating a package:

```bash
npx expo export --platform android --source-maps --output-dir <temp folder>
node scripts/generate-licenses.cjs <temp folder>
```

Then review the changes in `src/constants/licenses.json` and update the table above. Check a new package's licence before adding it. If a licence is not free and open (for example, no licence or a paid licence), do not add the package.

