# JEEForge — HANDOFF v8.1 (instructions for the next session)
Date: 2026-11-29. Branch `v7.7-play-app` (last commit `927d755`, v8.0, ALL TESTS PASSED 20 groups). Live `main` = v7.8.
Read first: `HANDOFF_v8.0.md` (what v8.0 is), `ROADMAP.md` (launch steps), `SETUP_KEYS.md` (keys), rules §0 of
`HANDOFF_v7.6.md` (signing, no invented claims, never trust the client, copyright, no inline scripts, run tests).
Reply style: caveman mode + a token line at the end.

Do the tasks **in this order**. After each task: `python3 tools/split.py --sw-only`, `bash tools/run_all_tests.sh`,
commit, push to `v7.7-play-app`. Never push to `main` without the owner saying "deploy".

---
## 1. Fix Google sign-in in the v8.0 app (owner: "not working")
**Why it breaks:** v8.0 is a native app (WebView). Google blocks its web sign-in page inside WebViews
(`disallowed_useragent`), so the old Firebase popup/redirect flow (which worked in the TWA because that was Chrome)
cannot be used again as-is. v8.0 uses the phone account picker (`GoogleAuth.java`) → ID token → Firebase
`signInWithCredential`. It fails today because:
1. `JF_CONFIG.googleWebClientId` in `app.js` is empty (the app shows "not ready… use email").
2. No Android app / SHA-1 is registered in Firebase for `com.jeeforge.app`.

**Do:**
- Ask the owner for the Web client ID (Firebase → Authentication → Sign-in method → Google → Web SDK configuration).
  Put it in `JF_CONFIG.googleWebClientId`. It is public.
- Owner adds Android app + SHA-1s in Firebase (`SETUP_KEYS.md` §1: upload key, Play app-signing key, test key
  `F6:7A:42:CD:58:7B:EC:3C:9C:D7:0F:0B:2A:59:B3:6D:D6:95:2D:82`).
- Add a **fallback that keeps the Firebase flow the owner liked**: if the native picker fails with `config`/`error`,
  open Firebase's Google sign-in in a **Custom Tab** (real Chrome, allowed by Google) on
  `https://jeeforge.netlify.app/__/auth/...` via a small page (e.g. `/app-signin.html`) that runs
  `signInWithRedirect`, then returns to the app with an app link `https://jeeforge.netlify.app/app-auth#<short-lived
  custom token>`; backend mints it with `auth.createCustomToken(uid)` after verifying the Firebase ID token; app calls
  `signInWithCustomToken`. Token: single use, ≤ 2 min, stored server-side. Needs `androidx.browser`.
- Show a clear error with the real Credential Manager error code (log it to `/log`, scrubbed).
- Test: e2e (fake bridge) + owner phone test with both paths.

## 2. Syllabus coverage: NEET, JEE Main, JEE Advanced
- Get the **official** syllabi: NTA JEE Main 2027 information bulletin, JEE Advanced 2027 syllabus (IIT organising
  institute), NTA NEET-UG 2027 syllabus. Save the chapter/topic lists as `data/syllabus/{jee_main,jee_adv,neet}.json`
  with the source URL and date.
- Write `tools/syllabus_coverage.js`: for every official topic, count questions in `questions*.js` and PYQ practice
  files (by `s`/`ch`/topic fields). Output `audit/syllabus_coverage.md`: covered / thin (< 20 Q) / missing.
- Add missing chapters/topics to the app's syllabus tree (`SYLLABUS` in `app.js`) and write **our own** questions for
  missing/thin topics (≥ 20 each, mixed difficulty, own solutions; never copy coaching text). Mark AI-drafted questions
  `src:"jf"` and have them checked (answer key verified by solving) before shipping.
- **Topic-wise segregation:** add a `t` (topic) field to every question (map by chapter + keywords, then review);
  Practice → chapter → topic list with counts; search already exists (`jfPracticeSearch`). Keep IDs stable.
- Tests: every question has s/ch/t; every official topic has ≥ 1 question or is listed as missing in the audit.

## 3. Positioning text (store listing, website, Instagram)
Message to add (owner wording): *useful where you cannot carry books — and especially at exam time: one tap and
practice starts.* Proposed lines (no invented numbers or claims):
- "No books in the bag? One tap and you're practising — even offline."
- "Exam week: open, tap Today's 10, revise your Mistake Book. No setup, no searching."
Update: `store-listing/` text, Play short/full description, website hero (`index.html` landing `#jfx-landing`),
and the Instagram series. Instagram drafts (7 posts, "Abhyasa — 7 days to Gita Jayanti") were rendered in the old
scratchpad (lost on restart): regenerate with a script in `tools/marketing/` (Playwright, 1080×1350), commit the PNGs
to `store-listing/instagram/` with `captions.md`. Post 3 puzzle (our own): H = R → tan θ = 4.

## 4. Finished APK + full test of every function + load test
- **APK for the owner:** debug-signed test APK + release AAB (`./gradlew bundleRelease`, signed only on the owner's
  machine with `android/signing`; never touch keys here).
- **Function test pass:** extend `tools/e2e_full_test.js` into a checklist covering every tab/feature for Free, Plus,
  Pro, Parent add-on and trial (practice, Today's 10, mini/full/sectional/topic mocks, PYQs, notes, concept notes,
  AI doubt, mistake book, booster, analytics, rank estimate, reminders, widget bridge, payments web + Play, refund,
  offline, delete account). Report in `audit/function_test.md`.
- **Real-phone test:** cannot run in this sandbox (no emulator). Give the owner `ROADMAP.md` step 8 checklist.
- **Load test:** k6 or autocannon script `tools/load/` against a **staging** deploy (Netlify deploy preview), never
  production without the owner's OK. Scenarios: 50/200/500 concurrent users doing sign-in → /plans → /usage/question
  → /ai/chat (mock AI key on staging). Measure p50/p95, errors, Netlify function cold starts, RTDB read/write counts
  (Firebase Spark/Blaze limits: simultaneous connections, GB downloaded). Write `audit/load_test.md` with the limits
  found and what to upgrade (Firebase Blaze, Netlify plan, Groq rate limits).

## 5. Test accounts with every plan
- Do **not** hard-code accounts or passwords in git. After the backend is configured, run
  `node backend/scripts/set-admin.js <owner email>`, then in the app Profile → 🛠 Admin · give a plan, or add a script
  `backend/scripts/make-test-accounts.js` that creates Firebase Auth users `test+free|plus|pro|parent|trial@<owner
  domain>` with random passwords and grants plans via `users/{uid}/plan` (`term:"grant"`, 1 year). Print the passwords
  once to the owner's terminal only. Also add them as Play licence testers.

## 6. Parent WhatsApp weekly report
- Existing: `backend/lib/parentreport.js` (parent link + weekly report view, Parent add-on gated) and "Ask a parent to
  pay" WhatsApp link (website only).
- Add: a weekly **WhatsApp message** to the parent with the report link. Options: (a) WhatsApp Business Cloud API
  (Meta; needs a business number, an approved **utility template**, parent opt-in), (b) start with a "Share on
  WhatsApp" button for the student (no API, works now). Build (b) now, (a) behind env vars `WA_TOKEN`,
  `WA_PHONE_ID`, `WA_TEMPLATE` with a scheduled Netlify function (Sunday 7 pm IST), consent stored
  (`users/{uid}/parent/waOptIn`), rate limits, and STOP handling. Under-18 students: only with the parent consent
  already collected (consent flow v7.6).

## 7. Admin dashboard connected to the server
- Existing: admin panel in app (`openAdminPanel`, admin claim via `set-admin.js`), routes `/admin/users`,
  `/admin/users.csv`, `/admin/summary`, `/admin/grant-plan`.
- Build a separate **`/admin.html`** page (desktop): login with Firebase (admin claim required, checked on server for
  every route), tiles: signups/day, DAU, Today's 10 completion, paid users by plan, revenue (Razorpay + Play
  records), refunds, AI usage/cost, top weak chapters, question reports queue (approve/fix), user search + grant/revoke
  plan, reminder stats. New server routes under `/admin/*` (read-only aggregates; writes audited to `adminLog/`).
  Add to `build_site.js`, CSP, gate tests; e2e `tools/e2e_admin.js`.

## 8. Security review and hardening (app + server)
Run `/security-review` style pass and fix:
- Server: every route auth + rate limit; input validation (sizes, enums); `/log` scrubbing; Razorpay + Play
  verification paths; webhook signature + replay window; admin claim checks; CORS origins; helmet headers; no secrets
  in logs; dependency audit (`npm audit --omit=dev`), pin versions.
- DB rules: re-check every path (users write only own allowed fields; plan/addons/usage/reminder/playPurchases
  server-only); add emulator tests for each.
- Edge gate: token expiry, cookie scope, path normalisation tests (exists — extend).
- Web: CSP strict (no inline), `data-onclick` only, XSS tests for all user text (names, reports, AI output).
- Android: bridge origin lock (exists), no `addJavascriptInterface`, no file access, cleartext off, `allowBackup`
  false, R8 on, exported components minimal, PendingIntent immutable, OTA sha256 + minNative (exists); add
  Play Integrity API check on `/play/verify` and on sign-in (optional, server-side verdict); certificate pinning is
  NOT recommended (Netlify rotates certs).
- Write `SECURITY_AUDIT_v8.1.md` with findings → fixes → tests.

## 9. Play-ready release build
- versionCode 7, versionName 8.1.0; R8 + resource shrinking on; check startup time (< 2 s on a mid phone), smooth
  scrolling, dark mode, large font (130 %), small screens (360 dp), Android 8–16, back button everywhere, offline.
- Play listing assets: new screenshots from the current UI (Playwright, 1080×2400), feature graphic, short/full
  description with the §3 message. Data safety + content rating notes in `ROADMAP.md` §2.
- Deliver: test APK (send to owner), unsigned AAB + exact signing command for the owner.

## 10. Final handoff
Write `HANDOFF_v8.1.md` (done/left, tests, owner steps) and update `ROADMAP.md`. Launch target: Gita Jayanti
20 Dec 2026 (backup Datta Jayanti 23 Dec); the Play closed test (12 testers × 14 days) must start by ~30 Nov.
