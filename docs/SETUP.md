# Setup and deployment

## Local app

From `outputs/driving-theory`, run `npm start` and visit http://127.0.0.1:4173. Python 3 serves the files. `npm run build` requires Node.js and creates `dist/` after validating the question bank.

The existing public configuration connects to the live backend. To make an independent copy, first prepare your own Supabase project using the [backend notes](../outputs/driving-theory-backend/README.md), then replace the URL, publishable key, username-domain mappings and email redirect URL in `public-config.js`. Keep service-role credentials on the server only.

## Vercel

Import or deploy the `outputs/driving-theory` directory, not the entire package.

- Framework: Other / static
- Build command: `node build.cjs`
- Output directory: `dist`
- Install command: empty
- Node version: 24

The included `vercel.json` specifies the build and output settings. Vercel account access and project linking are intentionally not packaged. Choose the destination project when deploying with the Vercel CLI or dashboard. Deployment is a separate action; unpacking or building this ZIP does not deploy anything.

## Safe editing

Keep question IDs stable so saved attempts retain their explanations. If an answer key or option meaning changes, preserve the previous revision and introduce matching versioned server scoring keys before release. The frontend and server must agree on option order and correct answers.

Run the tests listed in the root README and build before deployment. For live verification, exercise practice, mistakes and saved history in each language mode using a dedicated test account or isolated local fixtures.
