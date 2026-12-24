# Android emulator on Windows

Use these commands from the BudgetTracker folder in a visible terminal. You need npm, the Android SDK with platform tools, and Expo Go installed on the emulator. The default Android Virtual Device (AVD) is named Bulsa_API_36.

| Command | What it does |
|---|---|
| `npm run emulator` | Opens Bulsa in Expo Go on port 8082. |
| `npm run emulator:close` | Asks whether to close the emulator and Expo (a), or keep Expo running (b). |
| `npm run emulator:close -- -Choice b` | Closes the emulator and leaves Expo running. |
| `npm run emulator:close -- -Choice a` | Closes the emulator and stops the verified Expo server for this checkout. |

Both commands accept `-- -Avd <name> -Port <port>` for a different emulator or port. The open command reuses a running emulator. If the requested emulator is absent, the close command asks before closing a different one. If several others are running, it offers the first one.

The close script requests a normal shutdown and checks that Android Debug Bridge (ADB) no longer lists the emulator. Quick Boot saves a snapshot when enabled. If ADB stops responding ("ADB did not respond to 'devices'"), the script restarts only the ADB server once and tries again; the emulator keeps running and reconnects. If ADB still fails, the script reports the problem. It never force-closes the emulator. The script stops Expo only when the listener matches the Expo start command in this checkout.

These commands preview the app in Expo Go. Expo Go cannot load Bulsa's own Android modules, so use a development build to test the backup file picker, sounds that follow the ringer, and the blank recent-apps preview of App Lock. See [contributor setup](../CONTRIBUTING.md) for checks and release steps.
