# Optional cloud accounts integrated into app.js

The application now supports real cloud accounts when configured. Empty `public-config.js` retains the existing clearly labeled device-local Student1 login. Supplying any cloud URL/key/enabled flag disables that fallback, including when configuration is incomplete or the SDK is missing. No Supabase project was provisioned and no deployment occurred.

Required script order: `data.js`, `learning-engine.js`, `vendor/supabase-2.117.1.js`, `public-config.js`, `cloud-sync.js`, `app.js`, then the root's learning content/UI scripts in their dependency order. Root owns `index.html` and `build.cjs` changes.

Public configuration is `globalThis.DRIVE_PUBLIC_CONFIG.supabase` with `url`, `publishableKey`, `student1AliasEmail`, `emailRedirectTo`, and `allowSignup:false`. Only enable signup after genuine email delivery/confirmation is configured. No password or secret key belongs in this file.

## Behavior

- Configured startup displays account verification before any student history is rendered. Old `drive.session` local flags never unlock cloud mode.
- Authenticated caches use `drive.account.<auth-UUID>.v2`; each account loads only its own cache. Sign-out/account switching clears in-memory history, active test, lesson draft and profile context. Cached results for other accounts remain isolated for their next verified sign-in.
- Local history keeps the original `drive.student1.v1` key and remains compatible with existing checks/backups.
- `db.lessonProgress` is an array. The learning addon's real steps/check attempts were exercised with cloud synchronization and a second device.
- Failed uploads remain in the per-user cache with `_sync.pending:true`; a visible warning and retry action distinguish local saving from successful cloud synchronization. A connection event retries; ordinary saves debounce synchronization.
- History is normalized and merged by immutable attempt IDs. Changed completed answers under an existing ID remain a visible conflict instead of overwriting history.
- Lesson completion records merge by lesson/version and completed step IDs. Current reviewed content generated `work/backend/lesson-seed.sql`: 23 allowed steps across six lessons. Regenerate when content changes.
- Active tests use revision checks. Cross-device conflicts preserve the local test and offer **Use the cloud test** or **Keep this device's test**. Clearing a completed test uses a revisioned tombstone. The active RPC now takes an explicit owner UUID to prevent a cross-account asynchronous clear.
- Student1 legacy progress is never uploaded automatically. Only the verified configured Student1 account sees a profile import option; its dialog states the exact completed-test and lesson-record counts. Import merges results and only adds the old unfinished test when the cloud account has none. The original local key remains unchanged.
- Cloud backups accept only the current account UUID, merge immutable completed history, include lesson progress and can replace the local unfinished test after the existing confirmation flow. Legacy Student1 backups use the separate explicit migration path.
- Signup, when enabled, accurately displays email-confirmation status without treating it as a successful sign-in.
- Display names/initials and account status update the existing profile/sidebar; all added copy has EN/RU/UZ translations. Existing hybrid modes remain intact.

## Learning addon helper

`globalThis.DriveAccount` exposes getters `ownerId`, `displayName`, `status`, `configured`, `isCloud`, and methods `scheduleSync()`, `syncNow()`, `migrateLegacy()`. Local mode returns owner `Student1`; configured signed-out mode returns no owner. Learning content must still require `authed` before saving progress.

## Verification

- Original `work/check.cjs` passed unchanged, including all 57 tests and language modes.
- `work/test-account-integration.cjs`: **10** mocked end-to-end scenarios passed, covering configured login-bypass rejection, two accounts, queue recovery, two-device active conflict choices, explicit legacy migration, owned backup isolation, corrupt-cache preservation, signup confirmation, and the real learning UI's completion syncing to another device.
- `work/backend/test-cloud-sync.cjs`: **12** adapter scenarios passed.
- `work/backend/test-schema.cjs`: **25** local real-PostgreSQL/RLS scenarios passed after adding explicit-owner RPC verification and executing the actual lesson seed.
- `work/test-learning-engine.cjs`: **14** scenarios passed.

Live Supabase email/Auth/RLS behavior and deployment remain unverified until the organization/project is selected and provisioned. The default empty config makes that limitation explicit; the app continues to save locally.
