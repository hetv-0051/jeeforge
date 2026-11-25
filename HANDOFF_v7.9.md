# JEEForge — HANDOFF v7.9 (new pricing, reminders, simpler Practice, mini mocks)
Date: 2026-11-25. Builds on `HANDOFF_v7.8.md` (rules §0 of `HANDOFF_v7.6.md` still apply). Branch: `v7.7-play-app`.
Live site (`main`) is still v7.8 until this branch is merged again.

## 1. Pricing (IMPROVEMENTS #3) — owner picked Option A + a higher Pro tier
Proposal and market check: `PRICING_PROPOSAL.md`. What is now in `backend/plans.config.json`:
| | Monthly | Exam pass 2027 (till 31 May 2027) | Exam pass 2028 (till 31 May 2028) |
|---|---|---|---|
| Free | ₹0 | — | — |
| **Plus** (plan id `basic`) | ₹99 | ₹699 | ₹1,199 |
| **Pro** | ₹199 | ₹1,199 | ₹1,999 |
| **Parent add-on** (on top of Plus or Pro) | +₹49 | +₹299 | +₹499 |

- **Free:** 30 questions/day, 10 PYQs/day, 1 mock/month, 3 AI doubts/day. All formula notes and chapter accuracy are now free.
- **Plus:** unlimited practice and JEE Main/NEET PYQs, 4 full mocks/month, 15 AI/day, spaced revision, weak-chapter drills,
  Exam Booster, full analytics, countdown plan.
- **Pro:** everything in Plus + JEE Advanced PYQs (NEET: JEE Physics/Chemistry PYQs), every mock, concept notes, rank
  estimate, mock review, replan after a mock, 50 AI/day. Concept notes and Advanced stay at Pro because the edge gate
  locks those files at Pro.
- **Parent add-on:** parent progress link + college list. Needs an active paid Plus/Pro plan (not a trial). Stored at
  `users/{uid}/addons/parent` (server-written only), refunded/revoked like plans.
- **Not sold any more:** Max and yearly terms. People who bought them keep them until expiry; legacy Max keeps the parent
  link and college list.
- The 7-day trial is still Pro. Upgrading Plus → Pro credits the unused days.
- "Most popular" on the Pro card became "Most complete" (there is no data behind "popular").
- Play app: still no prices (store mode). The `/plans` website shows Free · Plus · Pro · Parent add-on; the exam pass is
  the default option.

## 2. Next improvements
- **Practice tab:** search box ("Search a chapter or topic": chapter names + words in questions/key ideas), today's 10,
  then three big choices: **Practise a chapter · Take a test · Revise mistakes**. Everything else is under "More ways to
  practise". Tapping the Practice tab no longer pops up the difficulty picker (Adaptive practice is under More).
- **Take a test** chooser: Mini mock first, then full mock, sectional, topic test, previous-year paper.
- **Mini mocks:** new series `JM_MINI` / `NT_MINI` (15 questions · 30 min · real marking) and `JA_MINI` (15 · 45 min, hard).
  Not counted as full mocks. On Free, the 15 questions use the daily free questions (server-checked; limit wall if used up).
- **"Do these 3 things next"** on every test result: redo the wrong ones, practise the weakest chapter, speed up the
  slowest chapter (timed topic test), or a mini mock tomorrow. One tap each.
- **Streak freeze is visible:** the streak card says "🧊 1 streak freeze ready" or "used this week" (the freeze itself
  already existed: one missed day a week is forgiven).
- **Daily reminder (Top 5 #4):** Profile → "🔔 Daily reminder" → pick a time (6 am–11 pm, every 30 min). One push a day at
  that time, only on days the student has not practised (the app pings `/reminder/active` once a day).
  - Client `jf-remind.js` (+ vendored `firebase-messaging-compat.js` 10.12.2, hash pinned), push handler in `sw.js`.
  - Server: `backend/lib/remind.js`, routes `/reminder`, `/reminder/off`, `/reminder/active`; scheduled Netlify Function
    `remind` every 15 minutes (`netlify.toml`). Dead tokens are removed. Play-app tokens get a `?src=twa` link so the app
    stays in store mode.
  - Android: notification delegation on, `POST_NOTIFICATIONS` permission, version **7.9.0 / versionCode 5**.
- Not done: weekly XP leagues (needs a server leaderboard), Hindi, PYQs as text from official PDFs (Top 5 #5, several
  sessions).

## 3. Files
- New: `jf-remind.js`, `backend/lib/remind.js`, `netlify/functions/remind.js`, `vendor/firebase/firebase-messaging-compat.js`,
  `PRICING_PROPOSAL.md`, tests `backend/test/pricing.test.js`, `backend/test/remind.test.js`, `tools/e2e_pricing.js`,
  `tools/e2e_next.js`, fixture `backend/test/fixtures/plans-v7.7.json` (old prices, for the billing mechanics tests).
- Changed: `plans.config.json` (+ `plans.json`), `backend/lib/plans.js` (2nd exam pass, add-ons, `featureAllowed`),
  `billing.js`, `parentreport.js`, `app.js` (backend), `database.rules.json` (`users/{uid}/addons`, `users/{uid}/reminder`,
  `reminders/*` server-only), client `app.js`, `jf-ui.js`, `jf-exam.js`, `jf-access.js`, `jf-store.js`, `site.js`,
  `site.css`, `styles.css`, `index.html` (CSP: `fcmregistrations.googleapis.com`, `firebaseinstallations.googleapis.com`),
  `netlify.toml`, Android manifest / `DelegationService.java` / `build.gradle` / `twa-manifest.json`.

## 4. Tests
`bash tools/run_all_tests.sh`: **ALL TESTS PASSED**, 19 groups (backend unit 77, DB rules 12, new: e2e pricing v7.9, e2e next steps v7.9).
In this cloud sandbox the DB-rules group needs firebase-tools 13 first on `PATH` (firebase-tools 15 ignores `NO_PROXY`).

## 5. Owner to-do
1. **Deploy:** merge `v7.7-play-app` into `main` (Netlify builds `main`).
2. **Publish `database.rules.json`** (new: add-ons, reminders).
3. **Backend env vars** (still missing on the live site: `/v1/*` answers 503 "Backend not configured yet"): Netlify →
   Site settings → Environment variables (Functions): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`,
   `GROQ_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`. Without them: no payments, no AI, no server limits, no reminders.
4. **Reminders:** Firebase console → Project settings:
   - General → Your apps → web app → copy `appId` and the Project number;
   - Cloud Messaging → Web Push certificates → Generate key pair → copy the key.
   Put them in `app.js` `JF_CONFIG.firebaseAppId`, `firebaseSenderId`, `fcmVapidKey` (public values, safe to commit) or send
   them to me. The reminder row stays hidden until all three are set.
5. **Play:** build and sign the AAB (7.9.0, versionCode 5) with your keystore; the app now asks Android for notification
   permission when a student turns on reminders. Data safety: add "App activity / app interactions → push token,
   reminder time" if Play asks.
6. Re-check Google Play Payments policy before release (unchanged: no prices in the app).
