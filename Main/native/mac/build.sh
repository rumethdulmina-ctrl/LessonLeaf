#!/bin/sh
# Optional local rebuild with the Apple SDK and Xcode Command Line Tools.
set -eu
cd "$(dirname "$0")"
folder="$(mktemp -d "$PWD/rebuild.XXXXXX")"
app="$folder/LessonLeaf.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Info.plist "$app/Contents/"
cp Leaf.icns Phone.png "$app/Contents/Resources/"
node ../../scripts/device.mjs "$app/Contents/Resources/Reader.html"
xcrun clang -O2 -fobjc-arc -fblocks -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -framework Cocoa -framework WebKit LessonLeaf.m -o "$app/Contents/MacOS/LessonLeaf"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
printf 'Rebuilt %s\n' "$app"
