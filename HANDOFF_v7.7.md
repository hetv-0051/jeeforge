# JEEForge — HANDOFF v7.7 (Play app flow, offline study, XP levels, new logo)
Date: 2026-11-25. Builds on `HANDOFF_v7.6.md` (rules §0 still apply). Branch: `v7.7-play-app`.

## 1. What changed
- **Website purchase → app unlock.** After a payment on the website, a sheet says "Your <plan> plan is active",
  until when, and which account. It explains: open the JEEForge app, sign in with the same account, and the
  features unlock. On Android the button "Open the JEEForge app" opens the installed app; without the app it
  goes to the Play Store page. On a computer the button is the Play Store link.
- **The app unlocks by itself.** The app re-reads the server plan when it comes back to the foreground (and when
  the internet returns). A plan bought on the website unlocks without signing in again. In the Play app, Profile
  has a neutral "↻ Check my plan status" row (no price, no link).
- **Play rules kept.** Inside the Play app there is still no price, no buy button and no link or text that sends
  people to the website to pay. Telling people about the website happens outside the app (ads, the website, social
  media). See §3.
- **Offline.** Free study works without internet: syllabus, notes, practice questions, XP and progress. After
  sign-in, the free study files for the user's exam are saved on the phone (`jf_offline_ready`). Offline, picture-only
  PYQs are left out of practice (their images may not be on the phone); 3,000+ text questions remain.
- **Paid features need the internet.** Mock tests, timed tests, the rank estimator, previous-year papers and every
  feature in a paid plan show "· needs the internet" when offline. An "Offline" pill shows at the bottom.
- **Bug fixed.** The app unregistered its own service worker on every load, so it could never open offline
  (`app.js`, service-worker registration). Now only workers that are not `/sw.js` are removed.
- **XP levels.** A Level card on Home and Progress shows level, total XP, XP to the next level, and today's XP against
  a daily goal of 100. Levels: L2 = 100 XP, L3 = 300, L4 = 600, L5 = 1,000 (50·L·(L−1)). XP per correct answer is
  unchanged (easy 5, medium 10, hard 20, extreme 35). Today's XP (`jf_xp_days`) syncs with the other progress.
- **New logo everywhere.** The plain set-square mark is now used for:
  - the web icons, favicon, iOS icon and maskable icons
  - the in-app logo on the splash and sign-in screens
  - the Android launcher and adaptive icons and the splash screens
  - the Play icon (512) and the feature graphic (1024×500)

  The sign-in title is now "JEE" + blue "Forge". To re-render every icon from one source:
  `NODE_PATH=$(npm root -g) node tools/brand/make_icons.js`.
- **Android:** the TWA now opens `jeeforge.netlify.app` (the live, GitHub-deployed site); before, it opened
  `vjeeforge.netlify.app`, which serves an old build. Version is now 7.7.0, versionCode 3.

## 1b. Plan features that were listed but missing (now built)
An audit of every feature in `backend/plans.config.json` against the app found four that were listed in the plans
but not built, plus one in the wrong plan:
| Feature (plan) | Before | Now |
|---|---|---|
| Chapter accuracy (Basic) | missing | Progress card: every chapter practised, accuracy, seconds per question, weakest first |
| Weak-chapter drills (Pro) | missing | "💪 Weak-chapter drill" tile + button: 20 questions from the 3 weakest chapters (3+ answers, under 75%) |
| Concept notes (Pro) | missing | Notes tab: key ideas + common traps for all 93 chapters (653 notes, our own words), served from `/data/pyq/concepts.json` behind the edge gate (Pro+) |
| College list (Max) | shown to Pro; JEE Main ranks offered IITs (wrong) | Max only; JEE Main → NITs/IIITs/GFTIs, JEE Advanced → IITs, NEET → MBBS tiers; "guide only, check josaa.nic.in / mcc.nic.in" |
All other plan features were already built and gated (formula library, PYQs + daily limits on the server, spaced
revision, Exam Booster, full analytics, countdown plan, rank estimate, mock review, replan after mock, parent link).
Concept-note sources: `tools/concepts/*.py` → `python3 tools/concepts/build.py` (checks chapter names against SYLLABUS).
Test: `tools/e2e_features.js` (free / basic / pro / max). Full suite: 15 groups, ALL TESTS PASSED (backend 63, DB rules 12).

## 1c. Step-by-step PYQ solutions (AI, checked against the official key)
PYQs had only the official answer (9,231 picture questions, no solution). Now a "✨ Show step-by-step solution" button
on each PYQ answer asks the server (`POST /v1/ai/pyq-solution`, `backend/lib/pyqsol.js`):
- The AI is given the question (text and image) but **not** the answer. Its final answer must match the official key, or
  nothing is kept and the student's AI doubt is given back.
- A matching solution is saved at `pyqSolutions/{questionId}`. Every later student reads it straight from the database
  (no AI call, no quota). Database rule: signed-in users read, nobody writes from the app.
- Supported: single-answer MCQs and numericals (9,797 questions). Multi-correct and matching lists say "coming later".
- Uses the same `GROQ_API_KEY`. The vision model defaults to `meta-llama/llama-4-scout-17b-16e-instruct`; you can
  change it with the `AI_VISION_MODEL` env var.
- **Owner:** publish `database.rules.json` again (new `pyqSolutions` rule). Without the Groq key the button says
  "not available right now".
- Claim text updated: "official answers and AI step-by-step solutions" (onboarding, Play listing).

## 1d. Sign-in fix, plans website, app motion, owner access
- **Google sign-in in the app looped back to sign-up.** In the TWA, Chrome blocks the cross-site storage that the
  firebaseapp.com redirect needs. Inside the app, sign-in now uses this site's own `/__/auth` handler (already proxied
  by Netlify). The browser keeps the popup. Errors are now shown instead of a silent loop. **Owner:** add
  `https://jeeforge.netlify.app/__/auth/handler` to the Google OAuth web client (see WHAT_GOES_WHERE.md).
- **Plans website** at `/plans` (`plans.html`, `site.css`, `site.js`):
  - Dark, motion-design page: kinetic headline, floating phones with real app screens, scroll reveals and
    counters. Counts come from `data/pyq/index.json`; prices come from the server.
  - "Get <plan>" → `/?buy=<plan>&term=<term>` → the web app's normal checkout (sign-in, details, Razorpay, then
    "plan active, open the app").
  - Never inside the Play app. The web sign-in card links to it; the link is hidden in store mode.
- **App motion** (`jf-motion.js` + styles): cards slide in on every tab, splash/logo pop, an XP bar that animates and
  shines, press feedback, and a burst on level-up. Everything is off with reduced motion.
- **Owner/tester access:** admin-only `POST /v1/admin/grant-plan`, an admin card in Profile and
  `backend/scripts/grant-plan.js`, or edit `users/<uid>/plan` in the Firebase console.
- **Android:** a release build without the upload key now gives an unsigned AAB to sign (no more build crash).
- Tests: `tools/e2e_site.js` and `backend/test/grant.test.js`. Full suite: 16 groups, ALL TESTS PASSED
  (backend 64, DB rules 12).

## 2. Files
- New: `jf-access.js` (purchase sheet, plan re-check, offline rules, offline warm-up), `jf-xp.js` (levels).
- New: `tools/brand/mark.html` and `tools/brand/make_icons.js` (logo source and icon renderer).
- New tests: `tools/e2e_access.js` (purchase flow, store mode, offline locks, XP) and `tools/e2e_offline.js` (real
  service worker: online once, then a reload with the server down).
- Both new scripts were added to `index.html`, the `tools/build_site.js` allowlist and the `tools/split.py` precache.
- Tests: `bash tools/run_all_tests.sh` gives **ALL TESTS PASSED**, 14 groups.

## 3. Owner to-do
1. **Pick the final web address** (A `jeeforge.netlify.app` or B `vjeeforge.netlify.app`). The app now uses A. If
   you choose B, change `hostName` in `android/project/app/build.gradle` and `host` in `twa-manifest.json` back.
2. **App signing key.** Build and sign the AAB with your keystore (`android/project`, `./gradlew bundleRelease`).
   Then add Play's **app signing** SHA-256 to `.well-known/assetlinks.json`. Without it the app shows a browser bar.
3. **Play listing.** Upload these files:
   - `store-listing/play/app-icon-512.png`
   - `store-listing/play/feature-graphic.png`
   - new phone screenshots, if wanted
4. **Payments policy.** The app does not link to website payments, because Google Play's Payments policy does not
   allow steering to outside payment inside an app without joining one of Google's alternative billing programmes.
   Re-check the policy before release. If you later join a programme that allows a link, tell me and I'll add it
   behind a setting.
5. Ads and the website may say "Get Pro at <website>". That is outside the app and allowed.

## 4. Next ideas
- An opt-in "Save PYQ images for offline" download (JEE Main images are about 117 MB).
- A launch video with real people (needs a paid AI-video key).
