# iPhone 0.8.1

Use the arm64 IPA at /iphone-081 with Sideloadly on iOS 16 or later. Reuse the Apple account and bundle identifier of the previous installation. Launch once online. The updated app uses the full window, loads the private library over HTTPS, and stores a read-only study snapshot locally. See ../apple/README.md for build and test details.

## iPhone 0.5.1 (archived)

Version 0.5.1 at /iphone-051 updates the icons, local dashboard and offline syllabus using the existing arm64 executable. Run `bash native/iphone/package-update.sh` from Main with rcodesign and the sharp Node module installed to package it. Sideloadly must sign the IPA before installation. Use /phone in Safari for the free Home Screen web app.

## Previous build

The public download at /iphone-050 is an arm64 iOS 16+ development IPA. Sideloadly needs to sign and provision it for the device. Keep the same app identifier. Version 0.3.2 stays available for rollback. Its working scene setup and optional Safari mode have been retained.

The main app has a UIKit tab bar, selection feedback, system appearance support and pull to refresh. A WKWebView runs the packaged phone interface in the authenticated /phone/app document. Sync uses the same Sites identity and per-user API as the Mac. Only navigation and theme messages are accepted from the main document. Login pages are never injected with UI code. No credentials are shipped. Browser mode opens /phone and shares the same feature set, with a CSS navigation bar.

Run node scripts/phone.mjs <resource-directory> from the project root. Include the resulting Client.js and Offline.html at the root of the application bundle. The package includes the course list, font and landscape artwork. Offline.html reads those local resources without querying private data. Only saved account data and video playback require internet access. For an Apple SDK build use UIKit, Foundation, SafariServices and WebKit with ARC, the existing icon assets, Info.plist and main.m. Leave LEAF_CROSS_BUILD undefined. The older Xcode archive on the downloads page is explicitly labelled 0.3.

Each shipped binary has a UUID and executable image offsets in view/diagnostic.js. Regenerate the relevant entry on a rebuild. Only a matching crash report will identify an app frame. The reader works entirely on the device.

## Optional Screen Time development targets

The distributed Sideloadly build has no Family Controls entitlement, monitor or blocking bridge. Guided Access and daily App Limits are user-controlled alternatives. The sources under ScreenTime are for a future native build and have not been tested on Apple hardware.

1. Use an iOS 16+ Xcode app target with product module LessonLeaf. Add LLScreenTime.swift to the app only. Enable the Family Controls capability for both the app and its Device Activity Monitor extension. Use the entitlement in Focus.entitlements with the corresponding Apple-issued provisioning profiles. Distribution requires approval for both identifiers.
2. Create and embed the Device Activity Monitor extension using the Xcode template, adding FocusMonitor.swift to that target only. Set the principal class to $(PRODUCT_MODULE_NAME).FocusMonitor in its NSExtension dictionary. Keep the template extension point com.apple.deviceactivity.monitor-extension. The two targets use the same named Managed Settings store.
3. Define LL_SCREEN_TIME=1 in the app target's Objective-C preprocessor macros only when both targets are provisioned and the monitor is embedded. Keep LEAF_CROSS_BUILD undefined. Generate the client resources as above. Use an iPhone and verify signed capabilities before distributing any new launcher.
4. Test permission denied, permission revoked, explicit individual app selection, cancel, pause, break, resume, end, reload, lost network, killed app, terminated web content, time-zone changes and automatic shield removal at the deadline. A focus interval must have at least 16 minutes remaining to schedule the backup. Stopwatch shields expire after four hours. Selections live only in the app's memory. Apple can delay monitor callbacks. Never release if an app remains blocked unexpectedly.
