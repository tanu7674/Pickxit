#!/usr/bin/env bash
# Installs the app on the connected phone or emulator, runs the tests and collects the screenshots.
cd "$(dirname "$0")" || exit 1
./gradlew --no-daemon installDebug installDebugAndroidTest || exit 1
mkdir -p ../screenshots
adb logcat -c
adb shell am instrument -w com.pikxit.app.test/androidx.test.runner.AndroidJUnitRunner | tee ../screenshots/result.txt
adb pull /sdcard/Android/data/com.pikxit.app/files ../screenshots/
adb logcat -d -s chromium:V AndroidRuntime:E cr_AwContents:V > ../screenshots/log.txt
grep -q '^OK (2 tests)' ../screenshots/result.txt
