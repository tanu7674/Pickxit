#!/usr/bin/env bash
# Installs the app on the connected phone or emulator, runs the tests and collects the screenshots.
cd "$(dirname "$0")" || exit 1
./gradlew --no-daemon installDebug installDebugAndroidTest || exit 1
mkdir -p ../screenshots
adb logcat -c
adb shell am instrument -w com.pikxit.app.test/androidx.test.runner.AndroidJUnitRunner | tee ../screenshots/result.txt
adb pull /sdcard/Android/data/com.pikxit.app/files ../screenshots/
adb logcat -d -s chromium:V AndroidRuntime:E cr_AwContents:V > ../screenshots/log.txt
# TEMPORARY while setting up
grep -vE 'cr_|Accessib|INFO:CONSOLE' ../screenshots/log.txt | cut -c1-400 | sort -u -k6 | tail -25
for f in ../screenshots/files/*.jpg; do echo "IMG $(basename $f)"; base64 -w 3000 $f | sed 's/^/B64 /'; done
grep -q '^OK (2 tests)' ../screenshots/result.txt
