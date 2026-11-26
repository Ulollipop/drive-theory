# Drive Theory — iOS (.ipa) build & install

An iOS `.ipa` **cannot be built on Windows** — iOS compiles only with Xcode on macOS.
This repo builds one on a **cloud macOS runner** (GitHub Actions), so you don't need a Mac.
The workflow produces an **unsigned** `.ipa`; you sign + install it on your iPhone with a
free sideload tool.

## One-time: get the code on GitHub
GitHub Actions runs from GitHub, so the project must be pushed. The remote is already set
(`origin` = github.com/Ulollipop/drive-theory).

```bash
cd Drive-Theory
git add .github android-app docs .gitignore
git commit -m "Add iOS IPA build workflow"
git push -u origin main
```

If `git push` asks for credentials, use a GitHub **Personal Access Token** (Settings →
Developer settings → Tokens) as the password, or sign in with GitHub Desktop. The large
`3d-assets/` and `renders/` folders are gitignored, so the push stays small.

## Build the IPA
1. On GitHub: **Actions** tab → **Build iOS IPA (unsigned)** → **Run workflow**.
2. Wait ~10–15 min. The job: pulls the question images + `public-config.js` from your live
   site (they're kept out of the public repo), builds the web bundle, adds the Capacitor
   iOS project, and compiles an unsigned app.
3. When it's green, open the run → **Artifacts** → download **DriveTheory-unsigned-ipa**
   (a `.zip` containing `DriveTheory-unsigned.ipa`).

## Install on your iPhone (Windows PC)
The `.ipa` is unsigned, so install it with a tool that re-signs it with your Apple ID:

- **Sideloadly** (https://sideloadly.io) — Windows app. Plug in your iPhone, drag the
  `.ipa` in, enter your Apple ID, Start. Trust the profile on the phone under
  Settings → General → VPN & Device Management.
- **AltStore** is an alternative.

**Signing limits (Apple's rules, not ours):**
- **Free Apple ID:** the app works for **7 days**, then must be re-signed (re-run Sideloadly).
  Limited to 3 sideloaded apps at a time.
- **Paid Apple Developer account ($99/yr):** signs for **1 year** and allows more apps.

## Notes
- Bundle id: `uz.drivetheory.app`, name: **Drive Theory** (from `android-app/capacitor.config.json`).
- The app bundles the questions offline (images fetched from your site at build time); the
  large book PDFs/scans open from the hosted site, same as the Android APK.
- This workflow needs **no Apple secrets**. Signing happens on your PC via Sideloadly.
- To build on your own Mac instead: `cd android-app && npm install && bash make-www.sh &&
  npx cap add ios && npx cap open ios`, then set your Team in Xcode and Run to your device.
