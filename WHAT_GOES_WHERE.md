# JEEForge v7.7 — what goes where

## The 3 things you get
| # | File | What it is | Where it goes |
|---|---|---|---|
| 1 | `JEEForge-7.7.0-TEST.apk` | Test app for your phone (signed with a throwaway test key) | Install it directly on your Android phone |
| 2 | `JEEForge-7.7.0-PLAY-unsigned.aab` | The real Play Store app bundle (1.1 MB) | Sign it with your upload key, then upload in Play Console |
| 3 | Website | The app's website plus the new plans/payment page `/plans` | GitHub → Netlify (already connected); merge the `v7.7-play-app` branch into `main` |

`JEEForge-website-7.7.0-code.zip` is the website without the 10,000+ PYQ images. Use it to look at or keep the code.
The full site (with images) is on GitHub, and Netlify builds and serves it.

## Why the website zip was 140 MB
- About 149 MB of it is **10,033 PYQ question images**. They stay **on the server** (Netlify). A student only downloads
  the images of the questions they open.
- Everything else (the app, syllabus, notes, practice questions, plans page) is about **12 MB**.
- The **Android app itself is tiny**: 1.1 MB on Play. It opens the website inside the app (a "Trusted Web Activity").

## What lives where
| | Where it is | Works offline? |
|---|---|---|
| Syllabus, notes, formula flashcards | Inside the app, saved on the phone at first open | ✅ Yes |
| 4,300+ practice questions with solutions, Daily 10, XP, streak, progress | Saved on the phone at first open | ✅ Yes |
| Mock tests, timed tests, rank estimator | Server | ❌ Needs internet |
| Previous-year papers (10,039 PYQs + images), AI solutions | Server | ❌ Needs internet |
| JEE Advanced papers, concept notes, other paid features | Server, locked to the plan (edge gate) | ❌ Needs internet |
| Plans, payments (Razorpay) | Website only (`/plans`) — never inside the Play app | — |

How it works: the first time the app is opened with internet (to sign up), it saves the free study material on the
phone. From then on it opens and works in airplane mode. Paid material is checked against your plan on the server
every time, so it cannot be copied out of the app.

> If you want the free material inside the APK file itself (working offline before the very first sign-in), the app
> must be rebuilt as a different kind of Android app (WebView with native Google sign-in). This is possible, but it is
> a bigger change. Tell me if you want it.

## Your steps, in order
1. **Fix Google sign-in in the app (5 min).**
   1. Open Google Cloud Console → APIs & Services → Credentials.
   2. Open the OAuth client **"Web client (auto created by Google Service)"**. Its ID starts with
      `886813888833-3mq3ir7q…`. Do not use "Create credentials".
   3. Under **Authorized JavaScript origins**, add `https://jeeforge.netlify.app`.
   4. Under **Authorized redirect URIs**, add `https://jeeforge.netlify.app/__/auth/handler`.
   5. Click **Save**. It can take 5–10 minutes to start working.
2. **Make the website live:** on GitHub, merge `v7.7-play-app` into `main`. Netlify updates in about 2 minutes.
3. **Publish `database.rules.json`** in Firebase → Realtime Database → Rules.
4. **Give your own account full access** (pick one way):
   - Firebase Console → Authentication → copy your **User UID**. Then go to Realtime Database → `users` →
     *your UID* → `plan`, and set these values:
     `{"plan":"max","term":"grant","planActivatedAt":1764000000000,"planExpiresAt":1827100800000}` (Max until 25 Nov 2027).
   - Or, after `node backend/scripts/set-admin.js you@gmail.com`, use **Profile → 🛠 Admin · give a plan** in the app.
5. **Test with the TEST APK:**
   - sign up and sign in with email and with Google
   - open the website `/plans` and buy, then confirm the app unlocks
   - use airplane mode and check practice and notes still work
6. **Play Store:**
   1. Sign the bundle on your computer:
      `jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore upload-keystore.jks JEEForge-7.7.0-PLAY-unsigned.aab upload`
   2. Upload it to **Internal testing**.
   3. Copy Play's **App signing key SHA-256** into `.well-known/assetlinks.json`; this removes the address bar in the app.

## Test APK vs Play app
- **Test APK:** shows a thin address bar (it is not signed with your key) and installs alongside nothing else.
  Uninstall it before installing from Play.
- **Play app:** full screen. It has no prices and no payment links (Play rule). Plans bought on the website unlock in
  the app on the same account.
