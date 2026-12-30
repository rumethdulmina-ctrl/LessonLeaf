# LessonLeaf recovery project

This is a private development backup for the owner. It contains two separate dashboards, their server code, database definitions, native launcher sources, released installation files, the public class catalogue and automated tests. Keep the repository private. Never use the repository root as a public website.

| Folder | Contents |
| --- | --- |
| Main | Original Sites dashboard 0.15.0, Worker, D1 migrations, native apps and published downloads |
| Beta | Independent Netlify and Firebase dashboard 0.15.0 build, server and functions, launchers 0.14.0 and migration rehearsals |
| Netlify-package | Optional reduced dependency manifests for staging the public build. The full project uses the manifests inside Beta. |

The original service ran commit `f6cc58ae3251fd8c01624931cea5e72118749d75` at backup time. The beta's last confirmed online release was 0.14.1. Both source trees here include 0.15.0. Do not redirect original users to the beta. No real accounts have been mapped or moved.

## Keep an independent copy

This repository starts with a clean commit that omits the original deployment identifier, private invite examples and historical metadata. In GitHub Desktop, choose **File → Add Local Repository**, select the extracted LessonLeaf directory, then **Publish repository**. Leave **Keep this code private** selected and check the account before publishing. If extraction omitted the hidden Git folder, use the separate portable Git bundle with `git clone LessonLeaf.bundle LessonLeaf`. Store the encrypted recovery archive separately from the repository. Keep its recovery key in a password manager or separate offline vault.

## Rebuild from source

Use Node 24, npm and Python 3.10 or newer. Read both project READMEs for each platform. The following checks work without cloud credentials. The beta tests need local emulators and a compatible Java installation.

```sh
cd Main
npm run build
npm run validate
node scripts/test.mjs
node scripts/devices.mjs
node scripts/community.mjs
node scripts/discovery.mjs
cd ..
npm ci
npm test
python3 recover_database.py --self-test
cd Beta
npm ci
LEAF_PUBLIC_BUILD=1 npm run build
npm run check
```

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
