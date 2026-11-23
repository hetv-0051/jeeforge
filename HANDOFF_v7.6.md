# JEEForge — HANDOFF v7.6 (security + Play Store build done; website redesign next)
Date: 2026-11-22. In the next chat, upload `JEEForgev7.6.zip` and paste this file.
Older history: `HANDOFF_v7.5.2.md`, `HANDOFF_v7.0.md`, `PHASE11_NOTES.md`. Full security log + owner checklist: `SECURITY_AND_DEPLOY.md` (bottom).

## 0. Rules (never break)
- **Firebase:** project jeeforge-v-8bf02 (Singapore RTDB). Live site vjeeforge.netlify.app.
- **Signing:** never touch `android/signing` or any keystore. Never commit keys or `.env` files.
- **Claims:** no invented prices or claims. Never inflate counts.
- **Trust:** never trust the client for plan, price, quota or exam.
- **Replies:** caveman mode, with a token counter line at the end.
- **Copyright:** only question text + official/verified answer. Our own solutions. Never copy coaching solution text.
- **GUJCET:** skipped.
- **Builds:** after any change run `python3 tools/split.py --sw-only`, then `bash tools/run_all_tests.sh`.
- **New (v7.6):** no inline scripts or `onclick=` — use `data-onclick="fn('a')"` (runs via `jf-actions.js`). New public files must be added to `tools/build_site.js`. New premium files must be gated (`netlify/edge-functions/gate/core.mjs`). Vendor changes: `node tools/build_site.js --write-vendor-hashes`.
- **Website design:** owner will send design inspiration. Do not redesign before that.

## 1. State (v7.6.1)
- **Live:** jeeforge.netlify.app via GitHub `hetv-0051/jeeforge` (auto-deploy on push). Old vjeeforge project still shows a very old build — owner must pick the final address (A keep jeeforge / B rename to vjeeforge).
- **Gate:** edge function runs on all paths (Netlify static paths are case-insensitive). Live check ALL OK.
- **Backend:** firebase-admin 14 (audit clean); runs as Netlify Function `api` at `/v1` (`backend/netlify-handler.js`); client uses `location.origin + '/v1'`.
- **Content:** unchanged: 14,362 questions = 4,323 practice + 10,039 verified PYQs (JEE Main 8,078 · JEE Advanced 808 · NEET 1,153), 116 papers (94 timed), 10,033 PYQ images.
- **Files moved/split:** `practice_JEE.json` → `practice_MAIN.json` (public) + `practice_ADV.json` (gated). Advanced images `img/a20xx_*` → `img/adv/`. `tools/pyq/build_practice.py` writes the split files.
- **Security (details in SECURITY_AND_DEPLOY.md):**
  - 3A exam lock on the server (`users/{uid}/exam`, rules: create once, one change).
  - 3B Netlify Edge gate for Advanced papers/packs/images + JEE Phy/Chem pack (ID token + server plan/exam, HMAC image cookie, fails closed).
  - 3C payment race fixed (atomic claim), AI refund on provider error, per-account AI burst limit.
  - 3D strict CSP (no `unsafe-inline` scripts), headers, `dist/`-only publish, XSS fixes, log scrubbing, KaTeX 0.16.47, vendor hashes.
  - 3E/§6 store mode (`jf-store.js`): Play app shows no prices/buy/trial/parent-pay, "🔒 Included in <plan>", neutral About row; website still sells.
- **Bug found + fixed:** "Report a wrong question" button never worked (broken attribute quoting).
- **Android:** TWA, `com.jeeforge.app`, targetSdk 36, versionCode 2 / 7.6.0. AAB not built here (needs your keystore).

## 2. Tests (all in `bash tools/run_all_tests.sh`)
- Backend unit 59/59 (`cd backend && npm test`), DB rules 10/10 (`npm run test:rules`, Firebase emulator, needs Java).
- e2e: `e2e_v7_exam.js`, `e2e_exam_lock.js`, `e2e_gate.js`, `e2e_csp.js`, `e2e_xss.js`, `e2e_store.js`, `e2e_full_test.js` (run from `tools/`).
- The ERR_FAILED lines in e2e_v7_exam (now 6) are the test blocking Firebase on purpose.
- After each deploy: `bash tools/check_live_gate.sh` (live site; must print ALL OK).

## 3. Owner to-do (outside the code) — see the table at the end of SECURITY_AND_DEPLOY.md
1. Publish `database.rules.json`.
2. Netlify env var `JF_GATE_SECRET`; deploy with Git or `npx netlify-cli deploy --build --prod` (not drag-and-drop); run `check_live_gate.sh`.
3. Google OAuth origin + redirect; Firebase authorized domain; email enumeration protection; remove unused providers.
4. API key restrictions (referrer + Android SHA-1); App Check (reCAPTCHA Enterprise web, Play Integrity Android).
5. Backend now runs as a Netlify Function at `/v1` (v7.6.1): add the keys in Netlify env vars (Functions scope), Razorpay webhook to `/v1/razorpay-webhook`, then `set-admin.js`.
6. Play: build/sign AAB, add app-signing SHA-256 to `assetlinks.json`, Data safety (updated table in PLAY_STORE_LAUNCH.md), content rating, 13+ with parental consent, privacy + deletion URLs, internal testing → pre-launch report → Android 8–15 phones.
7. Re-check Google Play Payments policy before release.

## 4. Next phase
- **A. Website redesign** — wait for the owner's design inspiration. Keep: strict CSP (no inline JS), `data-onclick`, store mode rules (§6 of HANDOFF_v7.5.2), the allowlist in `build_site.js`.
- **B. Backend:** firebase-admin 14 done (v7.6.1, audit clean). Next: deploy it (step 9).
- **C. Play phase 2 (when paid demand grows):** User Choice Billing (India) + Play Billing Library + backend verification of Play purchase tokens.
- **D. Optional:** move `style-src` off `'unsafe-inline'`; server-side question/day counting already exists once the backend is live.

## 5. Rebuild order after adding PYQ papers
`make_paper.py` → `build_img_papers.py` → `build_main_papers.py` → `build_neet_papers.py` → `build_advold_papers.py` → `trim_top.py` (new images only) → `pyq_similarity.py` → `build_practice.py data/pyq` → `tools/split.py --sw-only` → `tools/run_all_tests.sh`. New Advanced images go in `data/pyq/img/adv/` (gated).
