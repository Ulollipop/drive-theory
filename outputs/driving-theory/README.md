# Drive frontend

See the [package README](../../README.md) for local startup, tests and layout.

The app supports EN, RU, UZ, EN+RU and EN+UZ. All 1,127 question entries have main explanations and individual answer-choice rationales. Explanations appear after answering in practice and in completed results, mistakes and saved test reviews. Active mock exams do not reveal answers.

`question-revisions.js` applies 64 editorial corrections and retains original questions for older attempt history. Scoring version `2026.10.21` preserves old scores while new attempts use corrected keys. Supabase must contain both version 1 and the new scoring keys.

`build.cjs` validates content and copies only public files into `dist/`. `data.js` and `assets/` hold the original bank; `learning-explanations-complete.js` supplies the complete explanation release. Keep all scripts in the order used by `index.html`.

Progress is cached per account and queued for Supabase. Profile includes manual sync; answers, completions and other actions trigger automatic saving. A previously verified account can use its cached progress during backend outages. This does not guarantee loading the website itself without a network connection.

Lessons are a guided curriculum of 24 chapters and 67 sections. `learning-curriculum.js` is generated from `work/curriculum/` (do not edit it by hand) and `learning-curriculum-ui.js` renders it. Books are included in their existing state. See [project status](../../docs/PROJECT-STATUS.md).
