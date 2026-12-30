# Apple app releases

The 0.8.1 iPhone app and 0.4.0 Mac app load the original LessonLeaf service. Both use a separate, nonpersistent WebKit view for the bundled reader. It opens over the full window at startup. Only the main frame of the production HTTPS library can submit a device snapshot. The snapshot includes a one-way account scope, study labels, notes, progress, subject choices, weekly activity and your own last synced daily rank. It omits session credentials, recording URLs, chats and source lists. The reader loads from the app bundle with no external scripts or account requests.

Mac keeps one restricted local copy in its cache. iPhone uses Application Support with backup exclusion and complete file protection. It migrates the old copy and falls back to cache if backup exclusion fails. Sign-out, an observed account change or disabling Offline library clears the copy. A person with access to your unlocked device can potentially read the last synced copy until it is cleared. Signing out on a different device cannot remotely erase a disconnected phone.

## Rebuilding

On a Mac, run `bash native/mac/build.sh` from the project root with Node and the Apple command line tools. For an iPhone target, use `native/iphone/main.m`, `native/iphone/Info.plist` and UIKit and WebKit. Use `node scripts/device.mjs /path/to/Reader.html` to generate the app resource from the same release. Include Reader.html in Copy Bundle Resources. Use the existing app identifier and your own signing identity. Optional Screen Time capabilities need Apple's entitlement and separate development targets.

The Linux packaging script `native/apple/build.py` expects the unmodified 0.5.1 IPA for icons and metadata, Node, Python 3 and LLVM 19 tools on PATH. Set `T` to a tools directory containing `apple-codesign-*/rcodesign` and `OUT` to a new empty staging directory outside the project. Run `python3 native/apple/build.py` from the project root. Independent verification on Apple hardware is still required. The cross-build uses compile-time API declarations, dynamically links system frameworks and produces ad hoc signatures. A real device requires provisioning. No development certificates, account passwords or provisioning profiles belong in this repository.

## Release checks

1. Verify the app bundle identifier, build number, supported orientations, CPU architectures, Reader.html and code signature metadata. Keep the previous downloads available.
2. Sign in online and let the library sync. Close the app, disable connectivity, reopen it and check saved progress, notes, search and bookmarks.
3. Rotate during startup, in the library and during playback. Check the system cutout, home indicator and the absence of a second toolbar. Confirm that a network return restores the live library.
4. Verify that no private library appears after sign-out or switching accounts. Test the Offline library control in Settings and a clean install without connectivity.
