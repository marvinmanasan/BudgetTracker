// Adds the build settings app.json cannot express. Everything else stays in app.json.
// Phones use ARM. The two x86 versions are only for emulators and were half of the APK, so
// they are built only when asked for: the `emulator` profile in eas.json sets BULSA_ALL_ARCHS.
const PHONE = ['arm64-v8a', 'armeabi-v7a'];
const EMULATOR = ['x86_64', 'x86'];

module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), ['expo-build-properties', {
    android: { buildArchs: process.env.BULSA_ALL_ARCHS === '1' ? [...PHONE, ...EMULATOR] : PHONE },
  }]],
});
