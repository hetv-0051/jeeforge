# JEEForge — v8.2.3 (1 Dec 2026)

Changes asked for after friends tested the app. Tests: `bash tools/run_all_tests.sh` (new group: `tools/e2e_v823.js`).

## What changed
| # | Ask | What was wrong | Fix |
|---|---|---|---|
| 1 | Google sign-in not working (Play build) | (a) **Confirmed on the live site:** the Chrome fallback page stops at Google's "Error 400: redirect_uri_mismatch", because `https://jeeforge.netlify.app/__/auth/handler` is not on the OAuth web client's redirect list (only the old vjeeforge address was added in v7.5.2). (b) **Most likely, not checkable from here:** the phone's own account picker fails for Play installs when the **Play app-signing key SHA-1** is not on the Firebase Android app. Play re-signs the app with that key, so the debug and upload SHA-1s are not enough. | (a) + (b) are console settings: **owner steps 1–3 below**. In code, extra keep rules for Credential Manager and Google ID in `proguard-rules.pro` (Android's guide lists them; the library already ships the main one, so this is a safety net, not a proven cause). New AAB: versionCode 8, 8.2.3. |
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
   - the new debug test APK `android/release/JEEForge-8.2.3-test.apk` (built with a new debug key):
     `40:C4:1F:41:A4:8E:6A:65:82:A6:C5:D5:CA:5D:6F:DB:FA:A3:FC:06`.
2. **Google Cloud → APIs & Services → Credentials → "Web client (auto created by Google Service)" (886813888833-3mq3…)**:
   - Authorized JavaScript origins: add `https://jeeforge.netlify.app`
   - Authorized redirect URIs: add `https://jeeforge.netlify.app/__/auth/handler`
   - Save. It can take 5 minutes to a few hours to start working.
3. **Google Cloud → APIs & Services → OAuth consent screen**: publishing status must be **In production**. If it says
   "Testing", only listed test users can sign in with Google.
4. **Firebase → Authentication → Settings → Authorized domains**: `jeeforge.netlify.app` must be listed.

Or build and sign it in one go on your computer: `cd android/project && ./gradlew bundleRelease`.

## Reaching phones
- Web changes (password eye, AI layout, limits, version text) reach the website **and the installed app** after a
  deploy (the app updates its web files from `/app-manifest.json`). Not deployed yet: say "deploy".
- Google sign-in starts working after owner steps 1–4 (no new app needed for those). The extra keep rules and the
  8.2.3 version number reach Play with the **new AAB** `android/release/JEEForge-8.2.3-unsigned.aab` (sign it on your
  computer: `jarsigner -keystore android/signing/upload-keystore.jks -signedjar JEEForge-8.2.3.aab android/release/JEEForge-8.2.3-unsigned.aab upload`).
- Server changes (unlimited Pro AI, limits) go live with the same deploy (Netlify Function `/v1`).

## To do next (owner decided)
- **Remove the student-details form before payment.** Ask only what is needed: name (+ state, for GST later). Parent's
  mobile only for "Ask a parent to pay". Everything else (board, medium, city, PIN, school, coaching, category, PwD)
  becomes optional in Profile, or is asked when a feature needs it (category / PwD only for the college list).
  Server: relax the `details_required` (428) check to the same fields; update Privacy "What we collect"; update tests.
- WhatsApp automatic parent report stays OFF and out of the policy (no `WA_*` keys).
- Done 2 Dec: consent by **email** (server emails the parent; set `SMTP_USER` + `SMTP_PASS`, see SETUP_KEYS.md),
  support Mon–Sat "as soon as we can", no separate backups (stated), policies dated 2 December 2026.
- Done: details form before paying = name + state (website); none before Google Play purchases.
