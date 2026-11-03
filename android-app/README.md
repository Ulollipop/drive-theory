# Drive Theory — Android APK

Wraps the current web app (`outputs/driving-theory`) in a [Capacitor](https://capacitorjs.com) WebView to produce an installable Android app.

- **App ID:** `uz.drivetheory.app`  ·  **Name:** Drive Theory  ·  **Capacitor:** 6 (needs JDK 17)
- **What's bundled (offline):** the full app, all 1,139 questions, question images and lesson figures.
- **What loads from the hosted site** (`drive-theory-practice.vercel.app`, needs internet): the book PDFs/Word files and the online book reader. This keeps the APK ~90 MB instead of ~300 MB.
- The build is **debug-signed** — fine for sideloading (BlueStacks, "install from unknown sources"), **not** for the Play Store. For Play, build a release AAB signed with your own keystore.

## Rebuild

Prerequisites: Node.js, a **JDK 17**, and the **Android SDK** (`platform-tools`, `platforms;android-34`, `build-tools;34.0.0`) with `ANDROID_HOME`/`JAVA_HOME` set.

```bash
# from this folder
npm install
./make-www.sh            # rebuilds the trimmed web bundle into ./www
npx cap add android      # first time only (creates ./android)
npx cap sync android     # copies www + plugins into the android project
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

After changing the web app, just re-run `./make-www.sh && npx cap sync android` then `./gradlew assembleDebug`.

## Notes
- Student sign-in / cloud sync use the live Supabase backend, same as the website. Signup confirmation emails link back to the website.
- The **admin panel** may be blocked in-app: the `drive-admin` Edge Function restricts origins to the production website, and the app's WebView origin differs. Students are unaffected.
- To brand the launcher icon, add a 1024×1024 `assets/icon.png` and run `npx @capacitor/assets generate --android`.
