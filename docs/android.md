# Android app

One APK, two ways to use it, chosen on the first screen:

- **Connect to server** opens your own Glovebox server, with its normal sign-in.
- **Continue without server** keeps everything on the phone. No account, no internet needed.

Android 10 or newer, with Android System WebView 111 or newer (an older one shows an
"update required" page).

## Using the app on its own

- Records, receipts and photos live in the app's private storage.
- The phone's screen lock (fingerprint, face or PIN) can protect the app.
- Reminders for insurance, road tax, NCT and reminders arrive as phone notifications
  30 days before, 7 days before and on the day. Android may deliver them a little late.
  Whether one that falls due while the phone is switched off still appears has not been verified.
- **Back up regularly.** Uninstalling the app, clearing its storage or losing the phone
  loses the records. Open the phone button in the header to save a backup file, with an
  optional password, and keep it somewhere else.
- A JSON export from the web app can be imported. Exports made before 1.9.3 have no attachments.

## Building

Needs Docker, Node and pnpm. The Android SDK is inside the build image.

```bash
mobile/build-apk.sh          # mobile/dist/glovebox-<version>.apk, signed
mobile/build-apk.sh debug    # debug build, inspectable from a computer
```

The first build creates the `glovebox-android:build` image.

### Without Docker, on a Mac or another computer

Needs JDK 21, Node 24, and an Android SDK with `platforms;android-37.0` and
`build-tools;36.0.0` (`ANDROID_HOME`). From the repository root:

```bash
corepack pnpm@10.34.5 install --frozen-lockfile
corepack pnpm@10.34.5 build:mobile
rm -f mobile/www/service-worker.js && cp mobile/unsupported.html mobile/www/
cd mobile && npm ci && npx cap sync android
cd android && ./gradlew assembleRelease
```

Without the signing key this makes `app-release-unsigned.apk`. Sign it with `apksigner` on the
machine that has the key, so the key never has to be copied.

### Signing key

A release build reads `release.jks` (alias `glovebox`) and `signing.env`
(`GLOVEBOX_KEYSTORE_PASSWORD=...`) from `~/docker/glovebox-android/`, or the folder in
`GLOVEBOX_KEYS`. **Keep a copy of that folder somewhere safe and never commit it.** Android
only accepts an update signed with the same key; without it, people have to uninstall, which
erases their records.

To release a new version, raise `version` in `mobile/package.json` and both `versionName`
and `versionCode` in `mobile/android/app/build.gradle`.

## How it works

The APK holds a static build of the web app (`pnpm build:mobile`). On the phone, requests
to `/api/*` are answered by the same route handlers the server runs, over the phone's SQLite
(`src/lib/mobile/`). Server-only modules are swapped by `mobile/swaps.js`.

Tests: `pnpm test` runs the web tests and then the phone backend's tests.

## Emulator

```bash
cd mobile
docker build -f Dockerfile.emulator -t glovebox-android:emu .   # once
```

The emulator takes about 7 GB of memory. Check `free -h` before starting it, and do not
build while it is running on a busy host.
