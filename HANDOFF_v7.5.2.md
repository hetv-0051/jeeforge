# JEEForge — HANDOFF v7.5.2 (security + Play Store phase starts here)
Date: 2026-11-22. In the next chat, upload `JEEForgev7.5.2.zip` and paste this file.
The older history is in `HANDOFF_v7.0.md` and `PHASE11_NOTES.md`; read them only if needed.

## 0. Rules (never break)
- **Firebase:** project jeeforge-v-8bf02 (Singapore RTDB). The live site is vjeeforge.netlify.app.
- **Signing:** never touch `android/signing` or any keystore. Never commit keys or `.env` files.
- **Claims:** no invented prices or claims. Never inflate counts.
- **Trust:** never trust the client for plan, price, quota or exam.
- **Replies:** caveman mode, with a token counter line at the end.
- **Copyright:** use only question text plus the official/verified answer. Write our own solutions. Never copy coaching solution text.
- **GUJCET:** skipped.
- **Builds:** after any change, regenerate the service worker with `python3 tools/split.py --sw-only`, then run the tests (section 4).

## 1. State of the app (v7.5.2)
- **Content:** 14,362 questions = 4,323 practice bank + 10,039 verified PYQs.
  - JEE Main 2021–24: 8,078.
  - JEE Advanced: 808 (11 years, 2007–2025).
  - NEET 2020–25: 1,153.
  - Papers: 116, of which 94 run as full timed tests.
  - Images: 10,033 PYQ webp files, all present.
- **Exams:**
  - The exam is fixed at sign-up, with one correction allowed.
  - JEE Main: Main only. Advanced PYQs need Pro and an opt-in.
  - JEE Advanced: Main + Advanced.
  - NEET: NEET only. JEE Physics/Chemistry PYQs need Pro.
- **Plans:**
  - Free / Basic / Pro / Max, sold monthly, yearly or as an Exam pass.
  - The rank and percentile estimate is Pro and above everywhere: Progress tab, mock result and share card.
  - The pricing window shows a "Coming soon: JEE Main + Advanced plan" card to JEE students (no price).
- **Features:**
  - Practice hub: daily practice, topic tests, sectional tests, most asked.
  - Mock series for Main, Advanced and NEET, plus PYQ Mix mock series.
  - Pattern tags ("asked N×", with years) and similar-PYQ lists.
  - Flip flashcards, a 7-second setup animation, landing page, tour and upgrade hero.
- **Tests passing:**
  - Backend: 45/45 (`cd backend && npm test`).
  - `NODE_PATH=$(npm root -g) node tools/e2e_v7_exam.js`.
  - A full Playwright sweep of every tab and feature, as JEE Main free/pro, JEE Adv pro and NEET free/pro: 0 page errors. The 3 "ERR_FAILED" lines are the test blocking Firebase on purpose.

## 2. Owner to-do (outside the code)
1. **Google sign-in (fixes Error 400 redirect_uri_mismatch).**
   - Google Cloud console → APIs & Services → Credentials → OAuth Web client:
     - Add the origin `https://vjeeforge.netlify.app`.
     - Add the redirect URI `https://vjeeforge.netlify.app/__/auth/handler`.
   - Firebase → Authentication → Settings → Authorized domains: add `vjeeforge.netlify.app`.
2. **Firebase rules:** publish `database.rules.json` in the console after every rules change.
3. **Backend:** `backend/` is not deployed yet. It handles payments and plan writes. Replace the placeholder `api.jeeforge.example` (see LAUNCH_CHECKLIST.md).

## 3. NEXT PHASE — Security hardening (advanced) + Play Store build
Work in this order. After each step, run the tests and add a line to `SECURITY_AND_DEPLOY.md`.

### A. Server-enforced exam lock (no backend needed)
- **Database record:** `users/{uid}/exam = { exam, changes, setAt }`.
- **Rules:**
  - The record can be created only once.
  - It can be rewritten only when the stored `changes == 0`, and the new value must have `changes == 1`.
  - `exam` must be one of JEE_MAIN, JEE_ADV, NEET.
- **Client:** on login, read the exam from the server and override the local profile. `jfRequestExamChange` writes to the server first and changes the exam locally only if that write succeeds.
- **Tests:** add rules tests to `backend/test` using the Firebase emulator, or a rules unit-test script.

### B. Protect premium content
- **Today's gap:** `data/pyq/*` and `questions-*.js` are public static files. Anyone can download Advanced or NEET packs by URL.
- **Fix:**
  - Free and Basic content (each exam's own PYQs) stays static.
  - Pro packs (`practice_JEE.json`'s Advanced part, `practice_JEE_PC.json`, Advanced papers) are served by a Netlify Function or the backend. Before sending, it checks the Firebase ID token, plus the plan and exam from RTDB (written server-side only).
  - Split `practice_JEE.json` into `practice_MAIN.json` (public) and `practice_ADV.json` (gated).
  - Add short-lived signed URLs, or token-checked fetches, for the gated images in `data/pyq/img/advold` and the Advanced folders.

### C. Plan and quota enforcement on the server
- **Plans:** plans are written only by the backend, after payment verification. The rules already have `plan: .write false`; keep that.
  - Verify the Razorpay signature on the server.
  - Make payment webhooks idempotent.
  - Expiry is checked on the server.
- **Quotas:** daily quotas (questions/day, PYQs/day, mocks/month, AI doubts/day) are counted on the server: a backend endpoint, or RTDB counters with rules-limited increments. Today they are client-side only.
- **AI doubt solver:** call it only through the backend, with per-user rate limits. No AI key may ever reach the client.

### D. App and web hardening
- **CSP:** remove `'unsafe-inline'` from script-src. Move the inline scripts (the bank loader in index.html, onclick handlers) to files or hashes. Do this step by step, and re-run the e2e test after each step.
- **Headers:** in `netlify.toml`, add HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy and frame-ancestors 'none'.
- **XSS audit:** every `innerHTML` that uses user or remote data must go through `jfEsc` (doubt solver answers, notes, names, admin-imported questions). The admin panel must require the `admin` custom claim on the server.
- **Firebase:**
  - Turn on App Check: Play Integrity for Android, reCAPTCHA Enterprise for web.
  - Turn on email enumeration protection.
  - Restrict the API key by HTTP referrer and the Android app SHA-1.
  - Remove any unused providers.
- **Logs:** logs and the error reporter must never contain tokens, emails or answers.
- **Minors:** keep the existing parent-consent flow (DOB sheet; no cloud copy until a parent approves).
- **Dependencies:** run `npm audit` in backend. Pin vendor files and check their hashes.

### E. Play Store build (Trusted Web Activity or Capacitor; check what is in `android/` first)
- **Build:**
  - Make a signed AAB. The owner signs it with their own keystore; never touch `android/signing`.
  - targetSdk must be the latest Play requirement.
  - Add `assetlinks.json` on Netlify (`/.well-known/assetlinks.json`) with the release SHA-256, so the TWA opens without the URL bar.
- **Offline:**
  - The service worker already caches the shell and data.
  - Bundle the core banks in the APK, or prefetch them on first run.
  - Use the 7-part PYQ image split if the APK size limit matters, or rely on Play Asset Delivery.
- **Play Console:**
  - Data safety form: data collected = name, email, DOB (for consent) and progress. Encrypted in transit, with a deletion page (`delete-account.html`).
  - Content rating; target audience 13+ with parental consent; privacy policy URL (`privacy.html`).
  - Store listing text is in `store-listing/` and `PLAY_STORE_LAUNCH.md`. Update the counts to the real numbers in section 1.
  - In-app purchases: Play billing policy says digital subscriptions sold inside an Android app must use Google Play Billing (or the user-choice billing allowed in India). Razorpay alone is NOT allowed inside the Play build. Decide with the owner before the release.
- **Release checklist:**
  - Internal testing track first.
  - Pre-launch report clean.
  - Crash-free on Android 8–15.

### F. Deliverable at the end of the phase
- **One zip:** `JEEForgev7.6.zip`, containing the app, all images, the AAB build files (no keys), the updated rules and this handoff updated.
- **`SECURITY_AND_DEPLOY.md`:** for every finding, list what was fixed and what still needs the owner (console clicks, keys).

## 4. Test commands
```
cd backend && npm test
cd .. && NODE_PATH=$(npm root -g) node tools/e2e_v7_exam.js
python3 tools/split.py --sw-only
```
PYQ data check: the Python snippet in PHASE11_NOTES (it counts papers, ids, answers and missing images; expected 0 issues).

## 5. Rebuild order after adding PYQ papers
`make_paper.py` → `build_img_papers.py` → `build_main_papers.py` → `build_neet_papers.py` → `build_advold_papers.py` → `trim_top.py` (only on new images) → `pyq_similarity.py` → `build_practice.py` → `tools/split.py --sw-only`. The scripts are in `tools/pyq/`.

## 6. PAYMENT DECISION (owner chose the "safest path", 2026-11-22). Do this in phase 3E.
- **Phase 1, launch: the Netflix model.**
  - Students pay on the website (vjeeforge.netlify.app) with Razorpay. The backend verifies the payment and writes `users/{uid}/plan` (server-only).
  - The Play Store build (TWA/Capacitor) shows NO prices, NO buy/upgrade buttons, NO pricing window, NO links or text pointing to the website for payment. That is Google's anti-steering rule for digital goods in India.
  - Locked features show "🔒 Included in Pro" with no price or link. The login screen only says "Sign in to your JEEForge account".
  - **Build:** add a build flag such as `JF_CONFIG.storeBuild = true`, set when the app runs in the Play wrapper (TWA: check `document.referrer` starts with `android-app://`; or a query param from start_url `/?src=play`, saved in sessionStorage).
    - When `storeBuild` is true, `showUpgradeSheet`, `openPlans`, `jfPlansHTML`, the upgrade hero, "Ask a parent to pay", Restore Purchase→payment and every "See plans" CTA become neutral "Included in <plan>" text.
    - Test both builds: the website still sells.
  - **Allowed marketing:** the website, YouTube, Instagram, WhatsApp, schools, and emails/SMS to users who gave consent. Never inside the app.
- **Phase 2, when paid demand grows:** enroll in Google Play **User Choice Billing (India)**. Then Razorpay may appear inside the app next to Google Play Billing (lower fee). This needs Play Billing Library integration plus backend verification of Play purchase tokens.
- **Never:** hidden links, "visit our site to buy" text, or a webview to the pricing page in the Play build. That risks rejection or a developer account ban.
- **Before release:** re-check the current Play Payments policy, because these rules change.
