#!/usr/bin/env bash
set -euo pipefail
# Run in the project root with paths outside the public project for signing.
: "${ANDROID_JAR:?}" "${BUILD_TOOLS:?}" "${ECJ_JAR:?}" "${SIGN_KEY:?}" "${SIGN_PASS_FILE:?}" "${OUT:?}"
mkdir -p "$OUT"
b=$(mktemp -d "$OUT/apk-build.XXXXXXXX")
node scripts/offline.mjs "$b/assets"
cp -R native/android/res "$b/res"
mkdir -p "$b/res/drawable-nodpi" "$b/classes"
cp downloads/icon.png "$b/res/drawable-nodpi/leaf.png"
"$BUILD_TOOLS/aapt2" compile --dir "$b/res" -o "$b/resources.zip"
"$BUILD_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest native/android/AndroidManifest.xml -A "$b/assets/phone" -o "$b/unsigned.apk" "$b/resources.zip"
java -jar "$ECJ_JAR" -1.8 -proc:none -encoding UTF-8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$b/classes" native/android/StudyActivity.java
"$BUILD_TOOLS/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output "$b" "$b"/classes/app/lessonleaf/beta/*.class
(cd "$b" && zip -q unsigned.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f 4 "$b/unsigned.apk" "$b/aligned.apk"
apk="$OUT/LessonLeafBeta-0.14.0-Android.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$SIGN_KEY" --ks-key-alias lessonleaf --ks-pass "file:$SIGN_PASS_FILE" --out "$apk" "$b/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$apk"
"$BUILD_TOOLS/zipalign" -c 4 "$apk"
