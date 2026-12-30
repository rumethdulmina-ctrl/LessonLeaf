#!/usr/bin/env bash
set -euo pipefail
umask 022
: "${OUT:?}"
mkdir -p "$OUT"
OUT=$(realpath "$OUT")
stage=$(mktemp -d "$OUT/linux.XXXXXXXX")
node scripts/offline.mjs "$stage/assets"
base="$stage/deb"
pkg="$stage/LessonLeafBeta"
install -Dm755 native/desktop/lessonleaf "$base/usr/bin/lessonleaf-beta"
install -Dm644 native/desktop/lessonleaf.desktop "$base/usr/share/applications/lessonleaf-beta.desktop"
install -Dm644 "$stage/assets/desktop/Syllabus.html" "$base/usr/share/lessonleaf-beta/Syllabus.html"
install -Dm644 downloads/icon.png "$base/usr/share/pixmaps/lessonleaf-beta.png"
install -Dm755 native/desktop/lessonleaf "$pkg/lessonleaf"
install -Dm644 "$stage/assets/desktop/Syllabus.html" "$pkg/Syllabus.html"
cat > "$pkg/README.txt" <<'EOF'
LessonLeaf Beta 0.14.0 for Linux

Run ./lessonleaf in this folder with xdg-utils and a modern web browser
installed. Sign in with your usual Google account for your synced library.
An installed Chromium-based browser can open it in a separate app window.
Otherwise it opens in the default browser.

Open Syllabus.html directly to browse all four subjects offline. Select a
lesson when you are online to prefill a new recording.

Remove this folder to uninstall the portable edition. Your account data
stays in LessonLeaf.
EOF
mkdir -p "$base/DEBIAN"
cat >"$base/DEBIAN/control" <<'EOF'
Package: lessonleaf-beta
Version: 0.14.0
Architecture: all
Section: education
Priority: optional
Maintainer: LessonLeaf
Depends: xdg-utils
Recommends: www-browser
Homepage: https://lessonleaf-google-beta.netlify.app/
Description: LessonLeaf Beta A/L study library and offline syllabus
 Open your personal recordings dashboard using the system browser.
 Search the bundled Chemistry, Physics and Combined Maths topics offline.
EOF
(cd "$base" && find usr -type f -print0 | sort -z | xargs -0 md5sum >DEBIAN/md5sums)
dpkg-deb -Zxz --root-owner-group --build "$base" "$OUT/LessonLeafBeta-0.14.0-Linux-all.deb"
tar --owner=0 --group=0 --numeric-owner -C "$stage" -czf "$OUT/LessonLeafBeta-0.14.0-Linux.tar.gz" LessonLeafBeta
if command -v desktop-file-validate >/dev/null; then desktop-file-validate native/desktop/lessonleaf.desktop; fi
