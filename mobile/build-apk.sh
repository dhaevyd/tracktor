#!/usr/bin/env bash
# Builds the Android app: mobile/dist/glovebox-<version>.apk (signed). Pass "debug" for a debug build.
set -euo pipefail
cd "$(dirname "$0")"
KEYS="${GLOVEBOX_KEYS:-$HOME/docker/glovebox-android}"
VERSION=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' package.json)
TYPE="${1:-release}"

(cd .. && corepack pnpm@10.34.5 build:mobile)
rm -f www/service-worker.js
cp unsupported.html www/

docker image inspect glovebox-android:build >/dev/null 2>&1 || docker build -f Dockerfile.android \
  --build-arg CMDLINE_TOOLS_URL=https://dl.google.com/android/repository/commandlinetools-linux-17093898_latest.zip \
  -t glovebox-android:build .

[ -d node_modules ] || ./run-in-container.sh npm ci
./run-in-container.sh npx cap sync android

mkdir -p dist
if [ "$TYPE" = debug ]; then
  ./run-in-container.sh sh -c 'cd android && ./gradlew --no-daemon -q assembleDebug'
  cp android/app/build/outputs/apk/debug/app-debug.apk "dist/glovebox-$VERSION-debug.apk"
else
  [ -f "$KEYS/release.jks" ] || { echo "No signing key in $KEYS (see docs/android.md)" >&2; exit 1; }
  DOCKER_ARGS="--env-file $KEYS/signing.env -e GLOVEBOX_KEYSTORE=/keys/release.jks -v $KEYS/release.jks:/keys/release.jks:ro" \
    ./run-in-container.sh sh -c 'cd android && ./gradlew --no-daemon -q assembleRelease'
  cp android/app/build/outputs/apk/release/app-release.apk "dist/glovebox-$VERSION.apk"
fi
ls -l dist
