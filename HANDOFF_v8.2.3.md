# JEEForge — v8.2.3 (1 Dec 2026)

Changes asked for after friends tested the app. Tests: `bash tools/run_all_tests.sh` (new group: `tools/e2e_v823.js`).

## What changed
| # | Ask | What was wrong | Fix |
|---|---|---|---|
| 1 | Google sign-in not working (Play build) | (a) **Release builds strip Credential Manager's Google provider.** R8 (`minifyEnabled true`) removed classes that Credential Manager loads by name, so "Continue with Google" failed only in the Play build. The debug test APK has no R8, so it worked there. (b) **The Chrome fallback page stops at Google's "Error 400: redirect_uri_mismatch".** Checked live: `https://jeeforge.netlify.app/__/auth/handler` is not on the OAuth web client's redirect list. | (a) Keep rules added in `android/project/app/proguard-rules.pro` (the ones Android's Credential Manager guide asks for). Needs a **new AAB** (versionCode 8, 8.2.3). (b) Console setting, **owner step 2 below**. |
| 2 | Show password while typing | — | Eye button on Password and Confirm password (create account) and on Password (sign in). It is a 44 px tap target with a label, and it hides again when you switch page. |
| 3 | Remove the "made by V.het with AI" tag | — | Replaced by **JEEForge v8.2.3** (start screen, splash, notes footer). |
| 4 | Groq AI answers full of stars and messy | The answer was shown as raw text, so Markdown `**`, `###` and `\( \)` showed as symbols. | New safe formatter (`renderAIResponseSafe`, DOM only, no HTML from the AI): headings, **bold**, numbered steps, bullets, tables, code, KaTeX maths, plus "Chapter" chip, green **Answer** box and yellow **Tip** box. The server prompt now asks for that same layout every time. |
| 5 | Everyone gets the "today's free questions are done" popup | The app treated **any** 429 from the server as "daily limit reached" and blocked practice for the rest of the day. The server's general speed limit was **60 requests a minute per IP**, and many students share one IP (school Wi-Fi, Jio/Airtel mobile NAT), so normal use tripped it. Mini mocks send 15 counts at once. | The app blocks only on the server's real daily-limit answer (`limit: questionsPerDay / pyqPerDay`). A "too many requests" reply never blocks. The per-IP limit is now 300 a minute, keyed on Netlify's own client-IP header (a made-up X-Forwarded-For can't get around it). `/usage/question` adds its own per-account limit (90 a minute). Plus and Pro never see the wall. Same fix for the full-mock and AI 429 messages. |
| 6 | Unlimited AI doubts on Pro | — | `aiDoubtsPerDay: null` for Pro (and legacy Max). Plans, site and app show "Unlimited AI doubts". Use is still counted for the admin dashboard. The per-account burst limit (5 a minute) stays to stop abuse. |
| 7 | Version shows v6 | Browser/recent-apps title was "JEEForge v6.0"; `appVersion` was 7.5.2. | Title, `JF_CONFIG.appVersion`, footers and Android `versionName` → **8.2.3**, `versionCode` → **8**. |

## Owner steps for Google sign-in (do all four)
1. **Firebase → Project settings → Your apps → Android app `com.jeeforge.app` → Add fingerprint.** Add the **SHA-1** of:
   - Play Console → JEEForge → Test and release → App integrity → App signing → **App signing key certificate** (this is
     the key on every phone that installs from Play; without it the phone's account picker cannot sign in);
   - the **Upload key certificate** on the same page;
   - the debug test APK: `C3:F4:C9:C4:2B:BD:09:69:54:19:0E:5E:B7:87:85:36:16:EC:21:9D`.
2. **Google Cloud → APIs & Services → Credentials → "Web client (auto created by Google Service)" (886813888833-3mq3…)**:
   - Authorized JavaScript origins: add `https://jeeforge.netlify.app`
   - Authorized redirect URIs: add `https://jeeforge.netlify.app/__/auth/handler`
   - Save. It can take 5 minutes to a few hours to start working.
3. **Google Cloud → APIs & Services → OAuth consent screen**: publishing status must be **In production**. If it says
   "Testing", only listed test users can sign in with Google.
4. **Firebase → Authentication → Settings → Authorized domains**: `jeeforge.netlify.app` must be listed.

Then build and upload the new AAB (8.2.3, code 8), signed on your computer:
```
cd android/project && ./gradlew bundleRelease
```

## Reaching phones
- Web changes (password eye, AI layout, limits, version text) reach the website **and the installed app** after a
  deploy (the app updates its web files from `/app-manifest.json`). Not deployed yet: say "deploy".
- The Google sign-in fix inside the app (ProGuard rules) needs the **new AAB** on Play.
- Server changes (unlimited Pro AI, limits) go live with the same deploy (Netlify Function `/v1`).
