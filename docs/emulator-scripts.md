# Android emulator on Windows

Use these commands from the BudgetTracker folder in a visible terminal. You need npm, the Android SDK with platform tools, and Expo Go installed on the emulator. The default Android Virtual Device (AVD) is named Bulsa_API_36.

| Command | What it does |
|---|---|
| `npm run emulator` | Opens Bulsa in Expo Go on port 8082 with a 12% host CPU cap. |
| `npm run emulator:cpu -- 0` | Removes the CPU cap from the running emulator. |
| `npm run emulator:cpu` | Restores the 12% cap. |
| `npm run emulator:close` | Closes the emulator and stops this checkout's Expo server. |
| `npm run emulator:close -- -Choice b` | Closes the emulator and leaves Expo running. |
| `npm run emulator:close -- -Choice a` | Closes the emulator and stops the verified Expo server for this checkout. |

Leave the launch terminal open while Expo runs in it. Run the other commands in a second PowerShell window in the same folder. The launcher uses a local, anonymous Expo session with production JavaScript (`--no-dev`). Expo may warn that it has no cached signing certificate. The launcher restarts Expo Go to clear stale error screens and keeps saved app data. Save unfinished edits before relaunching.

The Windows Job Object limits the x86_64 emulator process only. The percentage is a share of the entire PC's CPU capacity. Use `npm run emulator -- -CpuPercent 0` for an uncapped launch. The cap stays with the emulator when you stop the launcher or launch again, and ends when the emulator exits.

For consistent testing, use the same Bulsa_API_36 AVD throughout. This PC uses Android 11 (API 30), 720 × 1600 at 320 dpi, 2 GB of RAM and eight requested cores (six visible to Android). The cap simulates CPU pressure. It cannot reproduce the OPPO A16's processor, GPU or memory management.

Open and close accept `-- -Avd <name> -Port <port>` for a different emulator or port. Open only one emulator at a time. If the requested emulator is absent, the close command asks before closing a different one. If several others are running, it offers the first one.

The close script requests a normal shutdown and checks that Android Debug Bridge (ADB) no longer lists the emulator. Quick Boot saves a snapshot when enabled. If ADB stops responding ("ADB did not respond to 'devices'"), the script restarts only the ADB server once and tries again; the emulator keeps running and reconnects. If ADB still fails, the script reports the problem. It never force-closes the emulator. The script stops Expo only when the listener matches the Expo start command in this checkout.

These commands preview the app in Expo Go. Expo Go cannot load Bulsa's own Android modules, so use a development build to test the backup file picker, sounds that follow the ringer, App Lock's blank recent-apps preview and the launcher shortcuts for adding expenses and income. See [contributor setup](../CONTRIBUTING.md) for checks and release steps.
