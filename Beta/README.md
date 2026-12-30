# LessonLeaf Beta

Dashboard 0.15.0 and launchers 0.14.0

[Public downloads](https://lessonleaf-google-beta.netlify.app/downloads) · [Demo](https://lessonleaf-google-beta.netlify.app/app?demo=1) · [Class library](https://lessonleaf-google-beta.netlify.app/recordings) · [Private library](https://lessonleaf-google-beta.netlify.app/app)

The website and downloads are public. The catalogue contains 894 public video links, including English and Sinhala lesson names. Some video owners restrict playback. A Google login opens a separate beta account. The demo keeps changes only while the page is open. Original accounts and notes still use their original service.

## Platform support

The browser provides online study, Google sign-in, dashboard updates, themes and quick actions. The platform launchers also include a searchable offline syllabus of 421 topics in 59 units for chemistry, physics, pure maths and applied maths. Selecting a topic opens a recording draft online. Sign-in and video playback require internet access.

- Windows uses the beta EXE installer.
- Linux has a Debian package and a portable archive.
- The Mac app is a universal, ad hoc signed test build. It has no Apple notarization.
- The iPhone IPA is for development and requires device signing. The build has no Apple Screen Time entitlement.
- Android uses a separate beta signature. Keep its signing material private for future beta updates.
- The optional Focus extension acts on selected websites in a compatible browser.

All eight public packages and their SHA-256 manifest are in `downloads/files`. The dashboard can update independently of the launcher files. The launchers do not replace previously installed original apps. Browser notifications require opt-in and work while the dashboard is open.

## Firebase access

The deployment uses Firebase Google Authentication on the Spark plan. Firebase web configuration identifies the project. The server verifies the Firebase ID token and passes the caller's token to Firestore. Each account has a distinct private library path. The server needs no administrator key in this mode.

The project owner can inspect setup options at `/app?setup=1` after signing in. A selection only displays rules. It has no effect until the Firebase project owner publishes those rules for the beta project's default Firestore database. Keep test-mode access disabled. Check the project name and preserve the previous rules before changes.

- **Private rules** allow one specific verified Google account. Applying them to a student deployment would revoke access for the other students.
- **Student rules** give each verified Google account a separate library. This opens enrollment and consumes the project's free quota. The private path stays the same. Sharing is off by default. Rankings share an alias and aggregate totals. Someone controlling their own client can misreport watch time, so these rankings are unsuitable for awards or grading. Messaging uses invitation codes. Messages are stored in Firestore. The recipient must accept before either party can read or send messages. Blocking cuts off both parties.
- `firestore.rules` at the root is the deny-all configuration for the local admin-backed sandbox. Publishing that file on this beta would block all access. Student rules live in `server/rules.mjs`. Owner-only rules are generated after verification.

The beta has no private Telegram session, private group archive or Google account access to YouTube playlists. Optional external services need separate authorization. Feedback is saved privately for manual review. Check Spark and Netlify usage before opening enrollment.

## Build and verify locally

Use Node 22.13 or newer, npm and Java 21. These checks use local emulators and generated identities. Keep cloud credentials out of the local test environment.

```sh
npm ci
npm run check
npm run preview
```

The preview starts at [localhost](http://127.0.0.1:3000). Wait for the test accounts to be ready. Mira has examples and Kavi starts empty. Use synthetic records only. Stop the preview before starting another emulator suite. The auth and Firestore emulator ports are 9198 and 8798.

The deployment build runs `npm run build` with Netlify's environment. Set `LEAF_PUBLIC_BUILD=1` for a local public-site build. Both verify the launcher manifest. The static site comes from `dist` and the authenticated API from `netlify/functions`. Keep all keys, test accounts, logs, private backups, signing tools and the source archive outside the deploy directory.

## Transfer readiness

`local/transfer-plan.mjs` validates an isolated library snapshot in memory. `tests/transfer.test.mjs` generates synthetic SQLite data and uses a separate Firestore emulator for verification and rollback. Invalid scopes, conflicting writes, unknown tables, unsupported sources and oversize batches require review. No worker or endpoint connects these tests to live accounts. The original database, private folders, identities and signing keys are excluded from this archive.

For larger recording libraries, `local/staged-rehearsal.mjs` uses only a local Firestore emulator. `tests/staged-transfer.test.mjs` exercises an interrupted 1,001-recording transfer. Batches are limited to 400 recordings and an estimated 6 MB each. Each batch and its progress marker commit together. Resume checks the source content and account assignment. The test dashboard sees the staged library only after every row and its metadata match the source. Rollback removes the link to the staged copy if it is unchanged. It refuses to roll back after a later edit. This rehearsal uses an isolated destination. The live dashboard has no access to it.

The existing limit for a single private settings and history document remains 750,000 bytes with up to 60 feedback entries. Larger histories need separate handling. The tests use generated account identifiers and synthetic data.

The chat rehearsal in `local/chat-plan.mjs` and `tests/chat-rehearsal.mjs` uses synthetic mappings between two sets of account identifiers. It requires a complete one-to-one mapping for all participants in a snapshot and checks both directions of each invitation. It preserves accepted, blocked, declined and pending states. Message ordering follows the old sequence, with a new counter scoped to each room. The rehearsal refuses to merge with existing rooms or orphaned messages and stops rollback if any records have changed. Chat snapshots over 450 documents still need a separate staging plan.

These tests verify data handling. They cannot prove that a person owns both accounts. No live reader, identity linking endpoint or production importer is included.

Before switching services, prove ownership of both accounts, reconcile each user's data and permissions, verify backups through an isolated restore, protect later edits during rollback, verify feature parity and test all target devices. Never link accounts based on display names or email alone.
