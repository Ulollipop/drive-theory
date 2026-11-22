# Security review — Drive Theory

Methodology: Anthropic's security-review (the `/security-review` recipe from
`anthropics/claude-code-security-review`), applied manually because the review ran
outside a git working tree. Scope: the deployed web app (`outputs/driving-theory`),
the Supabase backend (`outputs/driving-theory-backend`), the Edge Function, and the
build/deploy config. Date: 2026-11-04.

## Verdict

No critical or high-severity vulnerabilities found. The application is well
hardened. The items below are low-severity hardening and hygiene improvements plus
one correctness regression to fix before the next backend deploy.

## What is already done right (verified, not findings)

- **Server-authoritative scoring.** Correct answers live in `drive_private.question_keys`,
  revoked from `anon`/`authenticated`; clients never receive them. Scoring runs in
  `drive_private.validate_payload` via owned-row triggers, not an exposed RPC.
- **RLS everywhere.** `profiles`, `attempts`, `lesson_progress`, `active_attempt` all
  enable RLS and scope every policy to `auth.uid() = user_id`. No cross-user reads.
- **Immutable history.** `attempts` rejects UPDATE; payloads are re-validated and
  overwritten server-side on insert.
- **Admin authorization is server-verified.** `drive-admin` calls `auth.getUser(token)`
  on every request and checks `app_metadata.drive_role === 'admin'` — never
  `user_metadata`, a body-supplied role, or a client flag. Origin allowlist, 16 KB
  body cap, UUID validation, and protected-account guards are all present.
- **Output encoding.** `esc()` is a correct HTML escaper (`& < > " '`) and wraps every
  user-controlled string in the admin and profile renderers (display names, usernames,
  attempt names). Display name is free-form up to 80 chars, but it is always escaped.
- **Secrets.** No service-role key or private key is committed. The Edge Function and
  bootstrap script read `SUPABASE_SERVICE_ROLE_KEY` from the environment only;
  `public-config.js` exposes only the publishable (anon) key, which is safe by design.
  The Android release keystore and `keystore.properties` are gitignored.
- **Auth model.** PKCE flow, PBKDF2 (250k iterations, SHA-256) for device-local
  accounts, cached student identity explicitly marked "never authority for a cloud
  request," DB-level `managed-accounts` trigger blocking public signup.
- **Supply chain.** All scripts are same-origin/self-hosted; no third-party CDN tags,
  so no SRI gap.

## Findings

### 1. No HTTP security headers / Content-Security-Policy — Low (hardening)
`outputs/driving-theory/vercel.json` sets no `headers`. Because the app loads no
inline or third-party scripts, a strict CSP is cheap and would sharply limit the blast
radius of any future XSS. Recommend adding, via `vercel.json` `headers`:
`Content-Security-Policy` (default-src 'self'; connect-src 'self' the Supabase origin;
img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'),
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and
`Strict-Transport-Security`. Note: the inline bootstrap `<script>` in `index.html` and
pdfmake's workerless use of `blob:`/`data:` must be accommodated (e.g. a hashed inline
script and `script-src 'self' blob:`), so test the PDF download after applying.

### 2. Hardcoded demo credential in client source — Low
`app.js:205` has a fallback branch `username==='Student1' && password==='student1234'`.
It is only reachable when neither cloud nor the local-accounts module is active — dead
code in the deployed build (cloud is configured) — and even then it unlocks only
device-local data with no server trust. Impact is minimal, but a literal password in
shipped source is worth removing for hygiene and to avoid implying a real backdoor.

### 3. Server attempt-size cap is stale (1127 vs 1139) — Low (correctness, fail-closed)
`schema.sql:111` rejects `size > 1127`, but the bank is now 1139 questions and the
client (`cloud-sync.js` `normalizeAttempt`) allows up to 1139. A maximal
personalized/"all mistakes" attempt would be rejected by the server. This fails closed
(no security impact) but is a functional regression from adding test 58. Bump the
server cap to 1139 when the schema change is next applied.

### 4. Admin audit write is best-effort — Informational
In `handler.mjs`, `reset` and `delete` record the audit row with
`.then(()=>true,()=>false)` and proceed even if the audit insert fails (returning
`auditRecorded:false`). A failed audit therefore leaves an unlogged admin action.
Acceptable as designed; flagged so it is a conscious choice.

### 5. `verify_jwt = false` on the Edge Function — Informational (by design)
Documented in `ADMIN-SETUP.md` and fully compensated: the handler verifies the token
with `auth.getUser` and checks the role before any action. The CORS model is also
sound — admin calls require a Bearer token (not cookies), so CSRF does not apply, and
requests with no `Origin` are non-browser clients that still must pass auth. No change
needed; keep the early auth check first on any future edit to the handler.

## Suggested order of action

1. Add the `vercel.json` security headers + CSP (finding 1) and re-test PDF export.
2. Remove the `student1234` fallback (finding 2).
3. Bump the server size cap to 1139 the next time the schema is applied (finding 3).
