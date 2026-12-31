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
# Only bundle the official AndroidX Browser Binder interfaces. Pin the AAR.
curl -fsSL https://dl.google.com/dl/android/maven2/androidx/browser/browser/1.8.0/browser-1.8.0.aar -o "$b/browser.aar"
echo "2d6167b33bf6a064c37501501543702349e850ac62c732d1efa4e71063675456  $b/browser.aar" | sha256sum -c -
unzip -p "$b/browser.aar" classes.jar >"$b/browser.jar"
(cd "$b" && unzip -q browser.jar 'android/support/customtabs/ICustomTabs*.class' && zip -q binder.jar android/support/customtabs/*.class)
cp native/android/LICENSE-AndroidX.txt "$b/LICENSE-AndroidX.txt"
java -jar "$ECJ_JAR" -1.8 -classpath "$b/binder.jar" -proc:none -encoding UTF-8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$b/classes" native/android/StudyActivity.java
"$BUILD_TOOLS/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output "$b" "$b/binder.jar" "$b"/classes/app/lessonleaf/study/mobile/*.class
(cd "$b" && zip -q unsigned.apk classes.dex LICENSE-AndroidX.txt)
"$BUILD_TOOLS/zipalign" -f 4 "$b/unsigned.apk" "$b/aligned.apk"
apk="$OUT/LessonLeaf-0.6.0-Android.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$SIGN_KEY" --ks-key-alias lessonleaf --ks-pass "file:$SIGN_PASS_FILE" --out "$apk" "$b/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$apk"
digest=$("$BUILD_TOOLS/apksigner" verify --print-certs "$apk" | awk '/certificate SHA-256 digest:/{print $NF}')
test "$digest" = "$(node -p "require('./native/android/assetlinks.json')[0].target.sha256_cert_fingerprints[0].replaceAll(':','').toLowerCase()")"
"$BUILD_TOOLS/zipalign" -c 4 "$apk"
