# Credits and third-party notices

Bulsa's own code is under the [MIT License](LICENSE). Third-party parts keep their own licenses. Nothing in Bulsa is paid, cracked or copied from a commercial product. Every package listed here is free, open-source software.

The app also shows this information in **Settings → Credits and Licenses**. It is built from `src/constants/licenses.json`, which lists the exact packages inside the Android bundle. See "Keeping this up to date" below.

## Made for Bulsa

| Item | Files | Origin | License |
|---|---|---|---|
| Interaction sounds (save, error, tap, tab, selection, toggle, open, close, delete, Undo, typing and backspace) | `assets/sounds/*.wav` | Generated from math by `scripts/generate-sounds.cjs` (seeded filtered-noise ticks, small damped tones and one struck chime). No recordings, samples or sound libraries were used. | MIT (this project) |
| App icon, adaptive icon, monochrome icon | `assets/images/bulsa-*.png` | Original pocket shape drawn in Figma for Bulsa (see the 2026-11-12 licence audit). | MIT (this project) |
| Tab icons (Overview, Wallets, Budgets, Activity) | `assets/icons/*.png`, `*.svg` | Made for Bulsa by Codex, the AI coding assistant used on this project, and exported from Figma. They use simple, common shapes (house, wallet, calendar, list). The project owner confirmed this on 2026-12-15 and chose to keep them. | MIT (this project) |

## Open-source software in the app

JavaScript packages in the Android bundle (60 on 2026-12-25): 54 MIT, 2 ISC, 1 MIT AND Apache-2.0, 3 MIT AND OFL-1.1. The full list, with versions and copyright lines, is in `src/constants/licenses.json` and on the in-app screen.

Main parts:

| Part | License | Copyright |
|---|---|---|
| React, React Native (with the Hermes engine on Android) | MIT | Meta Platforms, Inc. and affiliates |
| Expo SDK modules (`expo`, `expo-router`, `expo-sqlite`, `expo-audio`, `expo-haptics`, `expo-symbols` and others) | MIT | 650 Industries, Inc. (Expo) |
| React Native Reanimated, Screens, Worklets | MIT | Software Mansion (the Worklets licence file says "Copyright (c) 2024 nobody"; shown as written) |
| React Native Safe Area Context | MIT | Th3rd Wave |
| Material Symbols font (icons on Android), via `@expo-google-fonts/material-symbols` | Apache-2.0 (font), MIT (package code) | Google LLC (font); Expo (package) |
| Noto Emoji font (category emojis), via `@expo-google-fonts/noto-emoji` | SIL Open Font License 1.1 (font), MIT (package code) | Google LLC (font); Expo (package) |
| Familjen Grotesk and Bitter fonts (titles and large amounts), via `@expo-google-fonts/familjen-grotesk` and `@expo-google-fonts/bitter` | SIL Open Font License 1.1 (fonts), MIT (package code) | The Familjen Grotesk Project Authors; The Bitter Project Authors (fonts); Expo (packages) |
| Figtree font (titles and large amounts in Capiz), from `@expo-google-fonts/figtree`. `scripts/generate-peso-font.cjs` adds a peso sign, which Figtree does not have; the changed file stays under the same license | SIL Open Font License 1.1 (font), MIT (package code) | The Figtree Project Authors (font); Expo (package) |
| React Native SVG | MIT | Horcrux |
| React Native View Shot (the month wrap picture) | MIT | Gaëtan Renaudeau |

**Native Android libraries.** The app lists 241 Android libraries from the release build's dependency list (`releaseRuntimeClasspath`, 2026-12-25). Licences: 174 Apache-2.0, 58 MIT, 6 Glide libraries under Apache-2.0 (dual-licensed with BSD-2-Clause), 2 BSD-3-Clause (Facebook Device Year Class, Bolts 1.4.0) and 1 BSD-2-Clause (libavif, which also bundles notices for dav1d, libyuv, the Independent JPEG Group code and others). The full list is in `src/constants/licenses.json` (`native`) and on the Credits screen. The three BSD licence files are copied verbatim from their source repositories into `licenses/native/` and shown in full in the app.

**Apple platforms.** On iOS, `expo-symbols` draws Apple's SF Symbols, which Apple's own terms cover. No SF Symbols artwork is copied into this repository.

Both lists were regenerated on 2026-12-25 for 3.0.0.

## Keeping this up to date

After adding, removing or updating a package:

```bash
npx expo export --platform android --source-maps --output-dir <temp folder>
node scripts/generate-licenses.cjs <temp folder>
# Native list (needs JDK 17+ and the Android SDK; android/ is generated and gitignored):
npx expo prebuild --platform android --no-install
cd android && ./gradlew :app:dependencies --configuration releaseRuntimeClasspath > <deps.txt> && cd ..
node scripts/generate-native-licenses.cjs <deps.txt>
# then delete android/ and revert the package.json script changes prebuild makes
```

Then review the changes in `src/constants/licenses.json` and update the table above. Check a new package's licence before adding it. If a licence is not free and open (for example, no licence or a paid licence), do not add the package.

