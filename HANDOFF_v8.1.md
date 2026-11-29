# JEEForge — HANDOFF v8.1
Date: 29 Nov 2026. Branch `v7.7-play-app` (live `main` is still v7.8 until you say "deploy"). Builds on `HANDOFF_v8.0.md`
(rules §0 of `HANDOFF_v7.6.md` still apply). Owner steps: **`ROADMAP.md` §2**; keys: **`SETUP_KEYS.md`**.
All tests: `bash tools/run_all_tests.sh` → **ALL TESTS PASSED** (27 groups; backend unit 102, DB rules 13).

## 1. Done (task → what changed)
| # | Task | Result |
|---|---|---|
| 1 | Google sign-in in the app | Web client ID set. Phone account picker first; if it fails (`config`/`error`), Google sign-in opens in **Chrome (Custom Tab)** on `/app-signin.html` → one-time code (2 min, single use, bound to a secret the app keeps) → `intent://auth` back to the app → Firebase custom token. Real error type shown + logged. App links only for `/` and `/index.html`. Tests: `e2e_appsignin.js`, `appauth.test.js`. |
| 2 | Syllabus coverage | Official lists in `data/syllabus/` (JEE Main 2027 = NTA, 24 Oct 2026; JEE Advanced and NEET 2027 not published yet → latest official 2026 used, flagged). Every question has `c` (official chapter) + `t` (topic). Practice → chapter → **topics** with counts; Syllabus tab shows official topics and "not in your exam"; own questions follow each exam's syllabus. **1,190 JEEForge original questions** for the 34 topics that had none (30/40/50 each by past-paper weight; 510 computed, 680 conceptual). **0 official topics missing**; thin topics (< 20) listed in `audit/syllabus_coverage.md`. |
| 3 | Positioning text + Instagram | **Deferred by you** until marketing starts. |
| 4 | Tests | `tools/e2e_functions.js`: 88 checks, every main feature × Free / Plus / Pro / Plus + Parent / trial → `audit/function_test.md`. Load test `tools/load/load_test.js` → `audit/load_test.md` (500 users, 0 server errors; upgrade Groq + Firebase Blaze before launch). |
| 5 | Test accounts | `node backend/scripts/make-test-accounts.js <your email>` → you+jf-free/plus/pro/parent/trial@…, passwords printed once, nothing in git. |
| 6 | WhatsApp parent report | Now: "Send on WhatsApp" with this week's numbers (website + app). Automatic weekly message (Sunday 7 pm IST) after the **parent** opts in on the report page; off until the 6 `WA_*` keys are set (`SETUP_KEYS.md`); STOP handled; under-18 only with parent consent. |
| 7 | Admin dashboard | `/admin.html` (desktop): sign-ups, daily active, Today's 10 completion, plans, revenue + refunds (Razorpay; Play at website price), AI use, weakest chapters, reminders, question-report queue, student search + plan change, admin log. Admin claim checked on the server; writes audited. |
| 8 | Security | `SECURITY_AUDIT_v8.1.md`: 8 findings fixed (413/400 errors, webhook replay window + dedupe + rate limit, pinned deps, rules test over every server-only path, gate path tricks, app links). `npm audit`: 0. |
| 9 | Play-ready build | versionCode **7**, versionName **8.1.0**, R8 + shrinking on. **Start time cut**: a fixed 1.8 s splash wait removed, and returning students open at once (plan / progress / exam lock load right after). Main screen in **≈ 0.8–1.8 s** with the CPU slowed 4× (was 3.2 s). 360 dp, dark, 130 % text, Back on every screen: all pass (`tools/play_check.js` → `audit/play_check.md`). New screenshots 1080 × 2400: `store-listing/play/v81/`. |

## 2. Files for you
- `android/release/JEEForge-8.1.0-test.apk` — debug-signed test APK (debug SHA-1 `C3:F4:C9:C4:2B:BD:09:69:54:19:0E:5E:B7:87:85:36:16:EC:21:9D`, add it in Firebase → Android app).
- `android/release/JEEForge-8.1.0-unsigned.aab` — release bundle, **unsigned**. Sign it on your computer:
  ```
  jarsigner -keystore android/signing/upload-keystore.jks -signedjar JEEForge-8.1.0.aab android/release/JEEForge-8.1.0-unsigned.aab upload
  ```
  (or put `android/signing/keystore.properties` in place and run `./gradlew bundleRelease` in `android/project`; it signs automatically).

## 3. Left / not done
- **Thin topics**: about 170–210 official topics per exam still have 1–19 own questions (`audit/syllabus_coverage.md`).
- **Teacher check** of the 680 conceptual questions (`audit/new_questions_v81.md`; marked `rv:"ai"`).
- **Native screens** (Kotlin/Compose, step by step): agreed after 8.1.
- **Marketing** (task 3): store text with the "no books in the bag" message, feature graphic, Instagram series.
- Not testable here: the app on a real phone (no emulator), staging load test, real WhatsApp / Play / Razorpay keys.

## 4. Things to know
- `jf-syllabus.js` and the `c`/`t` tags are generated: after editing `tools/syllabus/taxonomy.js` run
  `node tools/syllabus_build.js && node tools/syllabus_tag.js && node tools/syllabus_coverage.js`.
- New questions: `node tools/qgen/add_v81.js` regenerates ids 30001–31190 identically; targets in `tools/qgen/targets.js`.
- DB rules changed (new server-only paths: `appAuthCodes`, `wa_numbers`, `webhookEvents`, `adminLog`, `users/{uid}/parent`): paste `database.rules.json` again when deploying.
- New env (optional): `WA_*` (WhatsApp), `AI_COST_PER_1K_INR` (admin AI cost estimate).
