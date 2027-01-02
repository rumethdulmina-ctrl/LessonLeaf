# LessonLeaf

[Open LessonLeaf](https://lessonleaf-google-beta.netlify.app/app) · [Download apps](https://lessonleaf-google-beta.netlify.app/downloads) · [Open a demo](https://lessonleaf-google-beta.netlify.app/app?demo=1) · [Export my original library](https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/transfer)

Netlify serves the primary website from `Beta/`. Firebase Authentication and Firestore provide the Google library shared across devices. `Main/` maintains the original D1 library, account approvals, installer compatibility and rollback. Ordinary website visits now go to Netlify. This does not transfer private data.

[Open the original app to approve](https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/phone?legacy=1) · [Bring my original library](https://lessonleaf-google-beta.netlify.app/original/phone?action=copy) · [Earlier installers](https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/downloads?legacy=1)

Use **Library settings → Google sign-in** in the original app. Confirm the code and Google address, review the copy summary, then open the Google library. The original stays intact. This is a one-time copy into an empty destination. Original conversations and personal integrations stay on the original service. For rollback the `legacy=1` link keeps the original route, and the previous hosted version retains the original entry points.

Phone dashboards include **Library settings → Tablet mode**. Auto follows the device, and Turn left or Turn right places all controls sideways on a portrait screen. This preference stays on the device for that site.
 Keep personal exports, database snapshots, account credentials and signing keys outside the repository.

| Folder | Contents |
| --- | --- |
| Main | Original Sites dashboard 0.23.0, Worker, D1 migrations, native apps and published downloads |
| Beta | Independent Netlify and Firebase dashboard 0.17.3 build, server and functions, Android 0.15.0, other launchers 0.14.0 and migration rehearsals |
| Netlify-package | Optional reduced dependency manifests for staging the public build. The full project uses the manifests inside Beta. |

## Sign in with Google

[Open the original library with Google](https://lessonleaf-google-beta.netlify.app/original/phone). After a one-time approval on an already signed-in device, this entry uses the original library without requiring a second ChatGPT sign-in. The beta Firestore database remains separate. See [access and revocation](Main/README.md#google-access-in-0202).

### Copy from the original app without installing anything

1. Open **Library settings → Google sign-in** in your original library. Open the [Google entry](https://lessonleaf-google-beta.netlify.app/original/phone) in a browser. Select **Link existing library**, return to your original app, enter the code and review the email before approving.
2. In the signed-in Google window, open **Library settings → Copy to Firebase**. On desktop, use the sidebar. Check the address and recording count before confirming. This option requires the LessonLeaf Firebase default database and the separate student rules. [Check database setup](https://lessonleaf-google-beta.netlify.app/app?setup=1).
3. Wait for **Copy verified**, then open the [independent Google library](https://lessonleaf-google-beta.netlify.app/app). Check notes, watch positions and study history before making it your main library. Later changes in each library are independent. A conflict leaves the destination intact. If connectivity drops, inspect the destination before retrying.

This personal transfer excludes sign-in credentials, contact lists, chat messages, screenshots, public leaderboard entries and Telegram access. It handles up to 450 recordings, 60 feedback entries and 4 MB, subject to Firestore document limits. Keep your original and [download a private backup](https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/transfer) if the app cannot verify a copy.

## Mobile study tools

[Light preview](Main/downloads/home-light.webp) · [OLED preview](Main/downloads/home-oled.webp)

On Home, choose Focus, Rankings, YouTube or Chat. Use the arrow to go back one view or a bottom tab to return to the library. Minimize a recording before switching tools to keep the same video open. In the separate beta, personal accounts see My time and have no Chat tab.

### Liquid Glass on phones

Open **Library settings → Appearance → Liquid Glass**, try dragging across the sample bar, and choose **Save appearance**. The switch stays on this device for the current library. It uses the Glass surface. The Minimal surface and Reset switch it off. Reduced motion stops the glide and magnification. The live dock also follows landscape orientation. Offline reading and legacy native tab bars keep their own layout.

## Opening without signal

Install iPhone 0.8.1 or Mac 0.4.0 from the original download site to replace the native startup screen. On Windows and Linux, use your usual launcher and browser profile. [Android 0.6.0](https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/downloads?legacy=1#android) installs as **LessonLeaf Mobile** alongside the older app. The 0.5.0 signing key was unavailable. The new package has a distinct app ID and signing identity. Keep your old installation and sign in with the same account. [Android Beta 0.15.0](Beta/downloads/files/LessonLeafBeta-0.15.0-Android.apk) updates Beta 0.14.0 in place and uses Google sign-in on the separate Netlify service.

The Android launchers open the dashboard through the default browser. Compatible browsers verify the exact site and app certificate before hiding the toolbar. Other browsers may show a tab. Long-press the app icon for Resume, Add, Focus or the bundled offline syllabus. Keep each signing key outside source control. The Android build checks that the release certificate matches the corresponding public Digital Asset Links file.

Open online and sync once on each device. A local copy of titles, notes, bookmarks and watch positions can be read without a network connection. Playback, editing, chat and sync need connectivity. The reader closes automatically after the library reconnects. Files may be evicted if the device runs low on space. Sign out or disable Offline library before sharing an unlocked device. The cache is separate from your account backup and contains no credentials or downloaded video.

See [Apple packaging](Main/native/apple/README.md) for release details. The Netlify build is separate and does not move any existing account data.

## Using the app

[Add the phone app](https://lessonleaf-google-beta.netlify.app/phone) from Safari with **Share → Add to Home Screen**. In Library settings on a phone or in the desktop sidebar, choose **Appearance**. Preview OLED Black, pick an accent or use the custom colour picker, then choose **Save appearance**. The original and beta libraries each sync their own preferences.

Choose a subject and unit to save a recording. Leave the optional lesson at **Unit only** to find it under **Unit recordings**. Named lessons keep their own groups. The syllabus accepts තාපය for Thermal physics and තාපමිතිය for calorimetry.

## Publish the beta from GitHub

1. In the [existing Netlify project](https://app.netlify.com/projects/lessonleaf-google-beta/configuration/deploys#continuous-deployment), open **Continuous deployment → Link repository**. Select the GitHub repository `rumethdulmina-ctrl/LessonLeaf` and branch `main`. If the project is already linked, check the repository and branch.
2. Use the root `netlify.toml`. Netlify builds from `Beta`, publishes only its `dist` directory and bundles `netlify/functions`. Keep the existing Firebase settings for functions. The browser reads public settings from the running app. See [Firebase access](Beta/README.md#firebase-access). Never publish the repository root or drag the source archive into a static site.
3. Check the deploy log for a successful package and public file check. On [Downloads](https://lessonleaf-google-beta.netlify.app/downloads) verify **Dashboard 0.17.3** and all eight package links. Check that the [app](https://lessonleaf-google-beta.netlify.app/app) asks for Google sign-in and test the [Firebase connection](https://lessonleaf-google-beta.netlify.app/app?setup=1). Restore the previous successful Netlify deploy if any check fails.
4. Once deployed, follow the [personal copy instructions](Beta/README.md#copy-a-personal-library). Each user chooses whether to import a file. The original service remains independent. No deployment transfers live data or changes the original login.

The original application includes a signed-in export page added after the initial 0.15.0 snapshot. A GitHub ZIP contains source and installers. It does not contain a live database, signing identities or project secrets. Keep encrypted recovery files and their keys in separate secure storage.

## Rebuild from source

Use Node 24, npm and Python 3.10 or newer. Read both project READMEs for each platform. The following checks work without cloud credentials. The beta tests need local emulators and a compatible Java installation.

```sh
cd Main
npm run build
npm run validate
node scripts/test.mjs
node scripts/portable-test.mjs
node scripts/devices.mjs
node scripts/community.mjs
node scripts/discovery.mjs
cd ..
npm ci
npm test
# After also building Beta, run node liquid.test.mjs from the repository root.
python3 recover_database.py --self-test
cd Beta
npm ci
LEAF_PUBLIC_BUILD=1 npm run build
node scripts/check-public.mjs
npm run check
```

For an end-to-end test, start the local emulators with `npm run emulators` in Beta after the above checks. In a second terminal at the repository root run `FIRESTORE_EMULATOR_HOST=127.0.0.1:8798 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9198 GCLOUD_PROJECT=demo-lessonleaf node --test transfer.test.mjs`. This uses synthetic accounts and an in-memory database.

The optional phone checks use Playwright and Chromium. After building Main, install Playwright in the test environment and set `CHROMIUM_PATH` to the Chromium executable. Run `node mobile.test.cjs`, `node offline.test.cjs` and `node reporting.test.cjs` from the repository root. Set `LEAF_SCREENSHOTS` to an existing directory to retain the synthetic phone previews.

The root tests simulate YouTube in a DOM and exercise installation, landscape transitions, seeking, mini player and note retention with a synthetic database. Real devices and live video providers require separate validation.

Main runs with its original managed identity provider. The local development server uses a simulated identity. Never expose the development server publicly. To deploy, bind `DB` to the intended Sites database and use the project's real hosting manifest from the encrypted original source. Preserve the original access policy and host. The main Mac source is also unpacked at `Main/native/mac`. The old Xcode project in downloads is a historical package. Use `Main/native/iphone` for the current iPhone source.

For Netlify, set the base directory to `Beta`. Publish only `dist` and deploy the server functions through Netlify. Restore configuration through the existing service dashboards. Keep the Firebase project and authorized domain consistent with Google sign-in. The root Firestore rules in Beta are for isolated testing. See `Beta/README.md` before any rules change. Do not enable billing. The Apple beta build takes the absolute path to `Main/downloads` as ARTWORK. Use the original platform signing identities for upgrades. Signing material, environment values and user sessions are deliberately excluded.

## Private data recovery

The separately encrypted database snapshot contains original D1 user tables at a point in time. It excludes account credentials, external media, the provider's account system, service settings and private Telegram sessions. It cannot restore Google accounts or grant account access. Work on a trusted offline machine. Use GnuPG and the separate recovery key when prompted. Do not put passwords in shell commands.

```sh
mkdir -m 700 "$HOME/LessonLeaf-offline"
gpg --decrypt "$HOME/Downloads/LessonLeaf-data.json.gpg" | python3 recover_database.py "$HOME/LessonLeaf-offline/copy.sqlite"
```

The reconstruction script accepts the decrypted JSON on standard input, refuses overwrites and checks tables, constraints and integrity. Keep the resulting plaintext SQLite database on encrypted storage, outside repositories. This helper creates an offline file only. Keep the original encrypted snapshot unchanged. For exact source or earlier revisions use the separately encrypted main tarball or Git history bundle inside secure storage.

Rehearse any migration on synthetic accounts first. Establish verified links between each original account and its new Google identity before releasing private libraries. Reconcile recordings, notes, watch position, preferences and social data separately, verify access boundaries and keep a rollback copy. A matching display name or an email typed into a form is insufficient proof of ownership.

Run `node reporting.test.cjs` after building Main, with Node 24, Playwright and Chromium. This checks the phone banner, default sharing, opting out, automatic report checks and owner replies using synthetic accounts.
