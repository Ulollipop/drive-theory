# Drive Theory — application source package

Packaged 29 October 2026 from the local project. Includes the website source, original question pictures, vendored browser libraries, Supabase backend source, SQL scripts and Markdown documentation. This is an application-source package, not a backup of live user accounts or progress.

## Start locally

Requires Node.js (Node 24 is used by the deployment) and Python 3.

```sh
cd outputs/driving-theory
npm start
```

Open http://127.0.0.1:4173. Do not open index.html directly with a file URL.

```sh
npm run build
```

This validates all 1,127 multilingual explanations and creates the deployable `dist/` directory. The frontend needs no npm dependency installation; browser libraries are included in `vendor/`.

## Package layout

- `outputs/driving-theory/`: editable frontend, complete runtime question/explanation bank, diagrams, books and build configuration.
- `outputs/driving-theory-backend/`: database setup, answer keys, reset/admin support, account provisioning script and admin Edge Function.
- `work/`: automated app tests, and `work/curriculum/` with the guided-lesson sources and their generator (`python work/curriculum/build_curriculum.py`).
- `docs/`: setup notes, project status, release report and question-correction records.

See [SETUP.md](docs/SETUP.md), [PROJECT-STATUS.md](docs/PROJECT-STATUS.md) and the [backend README](outputs/driving-theory-backend/README.md).

## Accounts and data

The supplied `public-config.js` points to the existing Drive Supabase project using its public browser key. Signing in normally connects to that real backend. It does not contain server credentials. Live passwords, Auth sessions and student data are not exported. Use the app's account administration for new students.

For an independent copy, configure your own backend as described in SETUP.md. The package does not create or modify any cloud resources automatically.

## Tests

From the extracted package root:

```sh
node work/test-explanation-surfaces.cjs
node work/test-learning-ui.cjs
node work/test-learning-engine.cjs
node work/test-account-integration.cjs
node work/test-local-accounts.cjs
```

These use local fixtures and do not write to the live database. The bundled release report records the October 21 deployment checks; it is not a new audit of live accounts.

## Included content

The question pictures in `outputs/driving-theory/assets/` are original drawings and 3D renders made for this project. Third-party models used in them are listed in [CREDITS.md](CREDITS.md) and on the Credits page in the app. One picture (test 57, question 12) and the book scans, figures and PDFs are third-party material and are not included in this repository.

Question text comes from the supplied materials. Translations and explanatory content are study aids. Preserve source references and applicable third-party licenses when redistributing the package. Vendor licenses are included.
