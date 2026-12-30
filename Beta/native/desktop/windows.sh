#!/usr/bin/env bash
set -euo pipefail
: "${OUT:?}"
mkdir -p "$OUT"
OUT=$(realpath "$OUT")
stage=$(mktemp -d "$OUT/win.XXXXXXXX")
node scripts/offline.mjs "$stage/assets"
cp native/desktop/{main.c,app.rc,setup.nsi} "$stage/"
cp "$stage/assets/desktop/Syllabus.html" "$stage/"
convert downloads/icon.png -define icon:auto-resize=128,64,48,32,24,16 "$stage/app.ico"
cd "$stage"
zig cc -target x86_64-windows-gnu -Os -s -Wl,--subsystem,windows main.c app.rc -o LessonLeafBeta.exe -lshell32 -lole32 -luuid -luser32
makensis -V2 setup.nsi
cp LessonLeafBeta-0.14.0-Windows-Setup.exe "$OUT/"
