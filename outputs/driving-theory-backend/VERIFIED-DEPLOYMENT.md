# Verified deployment — 25 September 2026

Production: https://drive-theory-practice.vercel.app/
Vercel deployment: `dpl_AgMgTKD1EbYNRpud8P6o2L5mFsGB` (READY).
Supabase project: `ttguesyzcukphkhgegzc`, Drive Theory, The System, ap-south-1. The user confirmed the connector's $0/month project quote before creation.

Verified against the live backend:
- Student1, Sean1 and SeanAdmin sign in with the requested credentials; SeanAdmin opens administration automatically.
- Students see only their own rows and cannot call administration endpoints.
- Administrator create, activity review, password reset and delete work. Old passwords fail after reset. Deletion cascades through all progress tables and invalidates verified Auth identity.
- Two independent SDK sessions share server-scored attempts, completed lessons and unfinished tests.
- Invalid reset confirmation preserves data. Confirmed reset increments a generation and clears only the owner's progress; stale resets and all three stale write types are rejected.
- Server-managed account metadata is checked by a deferred database trigger; unmanaged account creation is rejected. The Auth dashboard signup flag was not changed.

Verified in two production browser sessions using a temporary student:
- An answer saves automatically and is visible in the other browser.
- A completed test appears in the second browser through manual profile sync.
- During a simulated Supabase fetch outage, an answer remains in the local pending cache.
- Reset in the second browser clears its progress; reconnecting the first discards its obsolete queued attempt and respects the reset.
- Profile sync and reset confirmation render on desktop/mobile. Reset cancellation preserves progress.

Local verification includes 19 cloud adapter cases, 16 account integration scenarios, 48 PostgreSQL reset checks and 25 database/RLS/scoring checks. Offline reload of a previously verified student cache is covered by integration tests. This is fallback for backend outages; the website itself still requires hosting/network availability to load when it is not already cached.

Expected conflicts use P0001/PROGRESS_RESET or PT409/ACTIVE_CONFLICT. Avoid intentionally raising SQLSTATE40001: deployed PostgREST versions can retry it indefinitely. See https://supabase.com/docs/guides/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b . The canonical schema and reset scripts already include the fix; postgrest-conflicts.sql upgrades an earlier installation.

English PDF and both final Word downloads were fetched from production and matched their exact release SHA-256 hashes. The reader contains239 English and239 checked Russian source pages, all239 original scans and320 typed answer-key cells.

Content scope:12 guided lessons and authored explanations for34 of1,127 questions. Remaining questions explicitly state that a reviewed explanation is not yet available. The source-book translation is an AI-prepared historical2025 edition with source defects and first-aid cautions marked; it is not a certified or current-law edition.
