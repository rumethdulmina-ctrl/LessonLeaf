#!/usr/bin/env bash
# Resource-only Sideloadly update for the tested 0.5.0 arm64 shell.
# Requires rcodesign, Node with sharp, Python 3, zip and unzip.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$(pwd)/downloads/LessonLeaf-0.5.1-iPhone.ipa"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
unzip -qq downloads/LessonLeaf-0.5.0-iPhone.ipa -d "$tmp"
app="$tmp/Payload/LessonLeaf.app"
rm -r "$app/_CodeSignature"
python3 - "$app" <<'PY'
import sys,plistlib
from pathlib import Path
file=Path(sys.argv[1])/'Info.plist'
app=plistlib.loads(file.read_bytes())
assert app['CFBundleVersion']=='6' and app['CFBundleShortVersionString']=='0.5.0'
app.update(CFBundleVersion='7',CFBundleShortVersionString='0.5.1')
file.write_bytes(plistlib.dumps(app))
PY
node scripts/phone.mjs "$app"
node - "$app" <<'JS'
const sharp=require('sharp'),fs=require('node:fs'),folder=process.argv[2]
async function build(){
 for(const name of fs.readdirSync(folder)){
  const match=name.match(/^Icon(\d+)@(\d)x\.png$/)
  if(match)await sharp('view/leaf.svg').resize(+match[1]*+match[2]).removeAlpha().png().toFile(folder+'/'+name)
 }
}
build().catch(e=>{console.error(e);process.exitCode=1})
JS
rcodesign sign "$app"
rcodesign print-signature-info "$app/LessonLeaf" >/dev/null
(cd "$tmp" && zip -qrX update.ipa Payload)
unzip -tq "$tmp/update.ipa"
cp "$tmp/update.ipa" "$out"
