# Project status

Source package date: 29 October 2026.

The October 21 explanation release contains 57 tests and 1,127 questions with English, Russian and Uzbek explanations and per-option rationales. Hybrid EN/RU and EN/UZ rendering is supported. Practice, completed results, mistakes and history use the same explanation bank.

64 question entries have wording, answer-choice, answer-key or illustration corrections. Historical wording and scores are retained for existing attempts. The previous and current scoring-key versions each contain 1,127 entries.

The release passed local content/build checks, browser review at desktop/mobile sizes, multilingual display, persistence and legacy-image checks. The production release was deployed to https://drive-theory-practice.vercel.app/ and the main public files were byte-matched to local sources at that time. See `release-report-oct21.json` for recorded details.

Lessons, personalized study features, account administration and books are included as already implemented. The later request to expand full lessons and rebuild the illustrated English book was deferred; this ZIP does not claim those separate tasks are complete.

## Guided curriculum (30 October 2026, not yet deployed)

The full-lesson expansion is now written. The course has 24 chapters and 67 guided sections, each with teaching text, book figures, a worked example, a common mistake and takeaways in EN/RU/UZ, followed by the chapter's question-bank checks. Six chapters are new: key terms, after a collision, first aid, special vehicles, motorways, and trams and route vehicles. The other 18 expand the existing lessons to content version 2; steps a student already completed in version 1 carry over.

- Source: `work/curriculum/chapters/*.json`. Run `python work/curriculum/build_curriculum.py` after editing; it checks the content and regenerates `outputs/driving-theory/learning-curriculum.js` and `outputs/driving-theory-backend/lesson-seed-v3-curriculum.sql`.
- `learning-curriculum-ui.js` renders the chapters. `build.cjs` now runs `verify-learning-content.cjs`, so an incomplete curriculum stops the build.
- Apply `lesson-seed-v3-curriculum.sql` to Supabase before deploying this frontend. Without it, cloud accounts cannot save version-2 lesson progress.
- The first-aid chapter follows current guidance (tourniquets are not loosened; CPR is 30:2 or compressions only) where the 2025 book is outdated. Russian and Uzbek text needs review by a native speaker, and the first-aid chapter by a qualified instructor, before release.
- The illustrated English book rebuild is still not done.

## New practice test 58 (30 October 2026, not yet deployed)

A 58th practice test of 12 questions was authored from the official Rules (lex.uz Resolution 172) and added to the bank, which is now **1,139 questions** (was 1,127). The questions are text-only, trilingual (EN/RU/UZ), each with a full reviewed explanation and per-option rationales, and cover overtaking, stopping vs parking, city and residential speed limits, towing speed, flashing green/yellow signals, equal-junction priority, the warning-triangle distance, M1 tyre tread, seat belts and U-turn bans. No existing question, answer key or scoring hash was changed.

- Source: `work/curriculum/chapters/../add_test58.py` (re-runnable; it appends the test to `data.js`, the explanations to `learning-explanations-complete.js`, bumps the bank count in `build.cjs` and `verify-learning-content.cjs`, bumps the per-attempt caps in `app.js`/`cloud-sync.js`, and writes the scoring-key migration).
- **Before deploying:** apply `outputs/driving-theory-backend/question-key-add-test58.sql` to Supabase. It appends the 12 keys to the existing `2026.10.21` bank version and does **not** disturb the hash-verified 1,127-key set. Without it, signed-in (cloud) students cannot save attempts for test 58 — the server rejects unknown question IDs.
- Verified: verifier, all five Node test scripts, `npm run build`, and a full browser run of test 58 in local mode (scoring and explanations correct). The Russian/Uzbek wording still wants a native-speaker check, as with the curriculum.
- This is the safe, licence-clean way to add questions: authored from the public legal text. Copyrighted question banks from other apps were not used. See `docs/question-sources.md`.

This archive excludes live student data, environment files, authentication files, node_modules, generated dist copies, OCR/model workspaces and Git history. It includes all frontend runtime assets and vendored dependencies.
