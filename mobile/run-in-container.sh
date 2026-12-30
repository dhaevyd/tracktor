#!/usr/bin/env bash
# Runs a command in the Android build image, in mobile/, as the current user. If memory runs out,
# the build is what gets killed, not the other services on the machine.
set -euo pipefail
cd "$(dirname "$0")"
exec docker run --rm --memory 3g --oom-score-adj 900 -u "$(id -u):$(id -g)" -v /etc/passwd:/etc/passwd:ro -e HOME=/cache \
  -e GRADLE_USER_HOME=/cache/gradle -e ANDROID_USER_HOME=/cache/android \
  -v glovebox-android-cache:/cache -v "$PWD":/work -w /work ${DOCKER_ARGS:-} glovebox-android:build "$@"
