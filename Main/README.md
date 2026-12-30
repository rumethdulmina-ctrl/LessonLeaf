# LessonLeaf
Personal study libraries for anyone with a ChatGPT account. Downloads and the sign-in page are public. The server depends on the Sites gateway to authenticate the ChatGPT account. It only uses the stable per-site ID, never an ID supplied by a form. Recordings are stored per user in DB. Every edit must match the last fetched revision.

The signed-in /phone route uses the phone layout. Use /?demo=1 for a temporary sample library. The live app at / fetches user data. The local preview has no platform authentication or persistent data. Changes made in sample mode reset on reload.

Build with bash scripts/build.sh, then run node scripts/validate-artifact.mjs and node scripts/test.mjs on Node 24. Use the contents of dist for deployment. Font and Lucide licenses are included in view.

## Dashboard 0.4

Mac and older phones use the root page. See native/iphone/README.md for version 0.5.0. Dashboard updates use per-device local activation. A saved preference or request is scoped to the authenticated account. All signed-in students can send daily review ideas when the original LESSONLEAF_REVIEW_OWNER server setting is present. All proposal reads use owner-scoped SQL or the owner’s Sites controls. The reply endpoint needs a single-use key tied to one pending request. See REVIEW.md for unattended review. Also run node scripts/devices.mjs for DOM simulation and two-device tests.

The four arrays in view/subjects.json preserve the existing subject IDs. Each row is a unit followed by short study labels. The pickers also retain previously saved labels and support custom lessons. The catalogue is a study aid, not an official list of every learning outcome.

Science unit headings follow Sri Lanka NIE English-medium materials for the syllabus implemented from 2017. Maths is arranged into practical topic groups, not verified official unit numbering. Study references include the following.

- [Chemistry syllabus](https://cdn.alevelapi.com/Prod/documents/0/chemistry/CHEMISTRY-2017-NEW-SYLLABUS-GRADE_12_13-ENGLISH-MEDIUM-AlevelApi.-com-PDF.pdf)
- [Physics Grade 12 guide](https://cdn.alevelapi.com/Prod/documents/misc/online-view/PHYSICS-TEACHERS-GUIDE-2019-GRADE-12-ENGLISH-MEDIUM-AlevelApi-PDF.pdf)
- [Physics Grade 13 guide](https://cdn.alevelapi.com/Prod/documents/misc/online-view/PHYSICS-TEACHERS-GUIDE-2019-GRADE-13-ENGLISH-MEDIUM-AlevelApi-PDF.pdf)
- [Combined Mathematics topic notes](https://www.mathsapi.com/2017/09/combined-maths-notes.html)
- [2024 Paper I](https://www.alevelapi.com/2024-al-combined-maths-paper-part-i-english-medium-online-view/) and [2024 Paper II](https://www.alevelapi.com/2024-al-combined-maths-paper-part-ii-english-medium-online-view/)

## Windows, Android and Linux 0.5.0

The OS browser handles online sessions. Desktop launches /desktop with an Edge or Chromium app window if available. Android uses a Custom Tab or ordinary browser at /phone. The offline syllabus has no account data, includes no external scripts, and links to a validated draft that the student must explicitly save.

For development, run the platform scripts from the repository root with OUT pointing to a separate absolute directory. The Linux script needs dpkg-deb and tar. Windows needs Zig 0.14, ImageMagick and NSIS 3.11. For Android, use Android SDK 35, Build Tools 35, JDK 21, ECJ 3.39 and the paths listed in native/android/build.sh. Keep the original Android key and password outside the repository and release archives. Use the same signing key and increment versionCode for binary updates. Copy only final installers to downloads and rebuild the Worker. A Windows code signing certificate was unavailable. The setup package installs under the current account.

## Dashboard update 0.6

The phone and desktop dashboards share a release notice. Choosing Install update loads the signed-in study script and remembers activation on that device. The iPhone 0.5.0 client recognizes the already mounted dashboard and retains its native tab bar and bundled offline syllabus. Updates to the installed launcher or offline resources still require an OS-specific package. The four original subjects remain in offline editions. New stream topics are online study groups and can be supplemented with custom units and lessons.

Study time is private by default. An account-level clock aggregates online activity by Sri Lankan calendar day with a 90-second gap limit. It measures player or timer activity, not verified attendance. Chat is opt-in, authorizes each read and write against the accepted pair, stores messages on the Site, and shows the latest 60 messages. It is not end-to-end encrypted. Do not use production data for tests.

The YouTube embed uses the IFrame API. Playlist access is off until a Google OAuth Web client is configured for this exact HTTPS origin with YouTube Data API v3 enabled and the read-only YouTube scope approved for the intended users. Supply only the public client ID in the Site variable GOOGLE_CLIENT_ID. Use the system browser if Google does not support embedded login. Access tokens stay in memory and playlist requests go to Google. The optional Focus extension is unpacked desktop Chromium software. It temporarily blocks new top-level visits in that profile, never reads browsing history and does not control other applications.

Run node scripts/community.mjs after the normal build, worker and device tests. It uses isolated SQLite and synthetic accounts. Check anonymous download bytes, authenticated script delivery, native phone launch, private-by-default rankings, requests and blocking when changing this release.

## Dashboard 0.7

Paste a video URL into Add recording. Lookup sends only the video ID to YouTube, with optional YouTube Data API v3 support when the host sets a server-side YOUTUBE_API_KEY. The default oEmbed path provides a title and author. The embedded YouTube player supplies timing when available. For public recordings the student may explicitly choose the Noembed fallback. No OAuth grant is needed for public links. Matching uses the title, channel and the student's selected subjects and saved lesson names locally. Suggestions can be incomplete or wrong. The user can edit all fields before saving. Private or restricted videos may remain unavailable.

The app stores elapsed watch time for saved recordings separately from playback position. A per-account clock limits credit to one active player across devices. Only intervals of observed movement count in the standard client. Network loss can cause missing time and the server cannot confirm attention. Previous study totals remain private. Sharing follows the existing opt-in alias setting and covers only playback logged since this release. Dates use Sri Lanka time and weeks start Monday.

See REVIEW.md for the linked daily review. Change releases.json once for a new tested dashboard release across phone and desktop. Add node scripts/lookup.mjs to the release checks. The public installers remain available on /downloads. They launch the live dashboard and keep their own binary versions.

## Dashboard 0.8

Find recordings searches the signed-in library and up to six public sources selected by that user. Telegram channel previews use the t.me public site. They can be missing, incomplete or unavailable. YouTube channel and playlist feeds cover recent items. Global in-app YouTube search uses the official YouTube Data API only if the host configures YOUTUBE_API_KEY. The web search links open YouTube or Google on the user's tap. No external search opens automatically.

The private Paste links tab reads plain text and optional single-group Telegram Desktop JSON locally. The user can review a batch of up to twenty distinct video links. Only a selected video ID is sent to metadata lookup. A saved recording can include an edited title, notes and a direct post link, visible only in the user's library. Telegram opens the linked message if the signed-in viewer has permission. A folder invitation is not a message source. The /telegram page is a settings shortcut and collects no sign-in data.

The weekly report groups actual recorded video watch time by Sri Lanka calendar day from Monday. Goals and public source lists sync per user with revision checks. Timestamps in square brackets at the start of note lines link to video positions. Run node scripts/discovery.mjs with the other verification scripts.

## Dashboard 0.9

The hosted interface uses the same account settings, video history and privacy choices as 0.8. Existing launchers receive the new layout on reload. The first tap on a study shortcut also loads the current study tools. An already open older page can fetch the matching style sheet without changing its library.

Both /?demo=1&panel=rankings and /phone?demo=1&panel=rankings open the dark sample leaderboard after sign-in. The sample aliases and watch times are isolated from the live rankings. For layout checks, cover a brand new account, a partially watched recording, an empty leaderboard with private time, a tie, both theme settings and reduced motion. Run node scripts/devices.mjs with the existing release checks.

## Dashboard 0.10

The English / සිංහල selector changes only course and recording labels. Device storage keeps the language under the signed-in library scope. The four main subjects use the same row order in view/subjects.json and view/sinhala.txt. Each row starts with a unit and has one translation per topic. The build checks row lengths. The other subject groups and common phrases are in view/sinhala-extra.txt. Study labels are aids for navigation. Custom titles keep their original text, with known phrases translated for display and matching. Saved group keys, timestamps and notes stay intact.

The optional personal folder is a read-only snapshot. Its endpoint requires the original owner ID from the authenticated request, the matching library scope and server-only configuration. Never expose its contents in a public asset, a client constant, a log, a shared plan or a test fixture. Removing the server-side folder configuration disables the feature. Never reassign the owner setting while a snapshot is attached. It holds no Telegram session and reads no new messages. Only opening a video for review runs the usual video lookup. Telegram links open separately. The existing public source search is independent.

Use bash scripts/build.sh followed by node scripts/test.mjs and node scripts/lookup.mjs for access and language regression tests.

## Dashboard 0.11

The Class library is available on /recordings and in Find recordings on both app clients. For example, /recordings?teacher=ap filters for Anuradha Perera. /recordings?q=Redox%20Amila selects matches in those lessons. The public GET endpoint /api/class-recordings reads only the curated snapshot built from view/recordings.json. Each topic stores its teacher code, syllabus reference, two display labels and a list of recordings. The fields for a recording are the YouTube ID, published title when available, channel, class day, brief lesson label and class type. Prefer the video title over conflicting class labels. A missing title shows its URL and an explicit status. Links can change availability. No playback guarantee is implied.

Public browsing works without a login. An Add action carries a video ID through ChatGPT sign-in, resolves it against this catalogue and opens an editable draft or the existing recording. Saving, completed status, progress and all notes remain user-scoped. The original account can still open private Telegram bookmarks from Find recordings. The private endpoint keeps the previous snapshot for compatibility. The shared index is separate. Keep Telegram invitations, internal group addresses, messages and session data out of it.

For release checks also run node scripts/discovery.mjs after building. It exercises the public catalogue, checks the data shape, and covers teacher, day and bilingual topic filtering.


## Dashboard 0.12

The viewer requests inline playback at the saved position on selection. It preconnects to YouTube and prepares the latest paused video's low-resolution poster on the device when data-saving mode is off. It never creates a hidden playback session. Browser autoplay restrictions, video availability, network buffering and YouTube's quality choices still apply. Expanded view resizes the same frame. External YouTube playback cannot sync position or study time.

Find recordings searches the library, class directory and any owner-only Telegram topics together. It matches saved folder aliases locally and loads the two sources independently. Folder metadata never enters the shared catalogue cache. The owner-only index is a snapshot. Public source searches still require a deliberate submission.

The installed clients use the online dashboard. A current tab running an older release can display Reload before the new Install update prompt. Browser notifications require permission and an active dashboard. Installation of the dashboard tools does not replace the device's native launcher.
