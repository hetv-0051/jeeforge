# JEEForge — handoff for a new chat

Paste this whole file into a new chat together with `JEEForge_v6_phase1.zip` and the audit file (`JEEForge_v6_App_Audit_4-Plan_Pricing_and_Build_Prompt.md`). **Do not upload the signing zip.**

## Where things are
- The app is in `JEEForge_v6/`:
  - `index.html`: the single-file web app (about 4 MB).
  - `backend/`: the Express API.
  - `database.rules.json`, `sw.js`, `manifest.json`, `netlify.toml`.
  - `android/project`: the Bubblewrap TWA for Google Play.
  - `store-listing/`: Play Store images.
- Docs: `SECURITY_AND_DEPLOY.md`, `PLAY_STORE_LAUNCH.md`, `PHASE1_NOTES.md`.
- The live site is `vjeeforge.netlify.app`. The Firebase project is `jeeforge-v-8bf02` (moved from `commercelab-2269` in v6.7). The Android package is `com.jeeforge.app`.
- The backend URL is still a placeholder: `https://api.jeeforge.example`. It appears in `JF_CONFIG.backendUrl` and in the CSP `connect-src`.

## What's done
1. **v5 → v6 security rebuild.**
   - Login is real Firebase Auth (email/password and Google). It replaces the old fake local login, which had a password bypass.
   - Every database call carries the user's login token, and `database.rules.json` is locked down.
   - Admin is a custom claim, set with `backend/scripts/set-admin.js`.
   - The plan is server-authoritative. The demo "activate plan" button is gone.
   - Account deletion was added, along with privacy, terms and delete-account pages.
   - The auth/plan code lives in `index.html`. Search for "JEEForge v6 — AUTH, CLOUD & PLAN LAYER".
2. **Play Store kit.**
   - A signed `.aab` (targetSdk 36, minSdk 24), PWA files, `assetlinks.json` (upload-key SHA only), the store graphics and the listing text.
   - Payments are hidden inside the Play app (`JF_IS_PLAY_BUILD`, detected via `/?src=twa`).
   - Google login inside the app uses a redirect through `/__/auth/*`, which Netlify proxies to Firebase.
3. **Audit build prompt, Phase 1 (plans and payments). Done; 20/20 backend tests pass (`cd backend && npm test`).**
   - The single price source is `backend/plans.config.json`, served at `GET /plans`. Prices are in paise:
     - Basic: 7900 / 34900 / 59900
     - Pro: 14900 / 69900 / 119900
     - Max: 29900 / 129900 / 219900
   - `backend/lib/plans.js` handles quotes, proration, the downgrade block (409) and the exam pass (refused when fewer than 14 days remain).
   - `backend/lib/billing.js`:
     - grants plans for captured payments only;
     - writes the plan, the order status and `payments/{id}` in one multi-path update, idempotent on paymentId;
     - handles webhooks for refund, failure and paid payment links;
     - provides `/trial` and `/parent-link`.
   - `backend/app.js` is an app factory; `server.js` wires in the real dependencies.
   - The client loads `/plans` and builds the upgrade sheet from it (3 terms per plan). `plus` was renamed to `basic`. The client sends `initiateRazorpayPayment(planId, term)`.
   - Features that don't exist yet are hidden from the sheet (`JF_FEATURE_NOT_BUILT`).

## Open decisions (user)
- Upgrade credit: base it on the list value (current behaviour) or on the amount actually charged?
- Play billing option before Phase 7. Choose one:
  - (a) Play Billing through the Digital Goods API;
  - (b) India alternative billing;
  - (c) sell on the web only.

## Progress update
- **Phase 2 is done**: server usage limits (IST), AI hardening, key screens and Pollinations removed. 29 backend tests pass. See PHASE2_NOTES.md.
- **Phase 3 is done**: can()/jfRequire gates, trial and parent-link buttons, expiry reminder. See PHASE3_NOTES.md.
- **Decisions taken:** proration uses list value; Play app = option (c), web-only purchases.
- **Phase 4 is done**: safe shuffle, audit tool, exam filter, report button. See PHASE4_NOTES.md.
- **Phase 5 is done**: cloud sync, split files (index/app/questions/styles), vendor self-hosted, hashed sw.js, /log. Edit app.js now (not inline). See PHASE5_NOTES.md.
- **Phase 6 is done** (PHASE6_NOTES.md). Test harness: scratchpad p7test.js pattern — ALWAYS block googleapis/identitytoolkit routes in tests.
- **Phase 7 is done** (PHASE7_NOTES.md). ALL 7 PHASES COMPLETE. Remaining: user deploy steps in LAUNCH_CHECKLIST.md + content work. (sync + offline), Phase 6 (UX), Phase 7 (compliance).

## Original Phase 2 spec (done)
1. Add `POST /usage/question {mode, questionId}` and `POST /usage/mock`, counted per uid per **IST** date. The client must call it in EVERY practice mode.
2. Harden `/ai/chat`:
   - build the system prompt on the server;
   - accept only user/assistant roles, at most 6 messages of at most 1500 chars each;
   - set max_tokens to 800;
   - use the quota from config and the IST date.
3. Remove the Pollinations fallback, the user-supplied Gemini/Groq key screens, and the "coming soon" doubt button.
4. Make the rules for `users/{uid}/plan`, usage and trials server-write only.

Then Phases 3–7 as written in the audit prompt. Stop after each phase and report: files changed, how to test, and anything unsure.

## Rules carried over
- Never touch `android/signing` or any keystore.
- No invented prices or claims, no "guarantee" wording.
- Never trust the client for plan, price or quota.
- The user prefers terse "caveman" replies with a token-counter line at the end.
