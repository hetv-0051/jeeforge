# JEEForge v6 — Security audit, fixes, and go-live checklist

## What was broken in v5.3

| # | Severity | Problem | Fixed in v6 |
|---|----------|---------|-------------|
| 1 | Critical | **Email sign-in bypass.** For any account with `passwordHashVersion >= 2`, `submitEmailAuth` logged the user in *before* the async password check, so any password worked. | Firebase Auth `signInWithEmailAndPassword` |
| 2 | Critical | **Fake Google login.** You typed any Gmail address and were logged in as that user. There was no OAuth. | Real Google OAuth popup/redirect |
| 3 | Critical | **Firebase Realtime DB used with no auth.** All REST calls had no token, so the rules must be public. Anyone could read every user's name/email, set their own `plan` to `max`, or delete or replace questions. | `?auth=<ID token>` on every call, plus locked `database.rules.json` |
| 4 | Critical | **Paid plan lived in localStorage.** Running `localStorage.jf_plan='"max"'` unlocked everything. `selectPlan()` also had a **"Demo mode: activate plan?"** confirm that granted any plan for free. | Plan is read only from `/users/{uid}/plan`, which only the backend can write. Demo path removed. |
| 5 | Critical | **Admin = whoever has the username `admin`.** Accounts were per device, so anyone could register `admin` locally. | Admin is a Firebase custom claim (`scripts/set-admin.js`), enforced by DB rules |
| 6 | High | Sample backend trusted the `amount` sent by the client, never checked that the order belonged to the user or that the payment amount matched, and had no webhook (a closed tab meant money was taken but no plan was given). | `server.js` sets the price itself, checks signature (timing-safe), order owner, payment status and amount, activates idempotently, and has a webhook backup |
| 7 | High | Passwords were hashed on the client with SHA-256, a fixed salt and a 4-char minimum, stored in localStorage. The legacy 32-bit `simpleHash` was still accepted. | Removed. Firebase handles credentials. Min 8 chars, letter + number. Password reset added. |
| 8 | High | CSP `connect-src` did not list `text.pollinations.ai`, so **the AI doubt solver was always blocked**. It also listed the invalid source `https://YOUR_BACKEND_URL`. | CSP rewritten. AI goes through the backend `/ai/chat`. |
| 9 | Medium | Shared device: user B saw user A's stats, because the global `jf_stats` and other keys were not cleared on switch or sign-out. | Keys are wiped and restored per uid |
| 10 | Medium | Gemini key was sent in the URL query string, and model `gemini-1.5-flash-8b` is retired. | Key moved to the `x-goog-api-key` header. Model is now `gemini-2.5-flash`. |
| 11 | Low | Prices didn't match: nudge said ₹149/₹299, plans said ₹99/₹199. "100 questions/day" vs `FREE_DAILY_LIMIT = 20`. | Text made consistent |
| 12 | Low | `getSession` and `openPlanSheet` were each defined twice, and there was dead code (`generateSessionToken`, `isLegacyHash`, `JF_API_KEY`). | Removed |

## Files
- `index.html`: the patched app. The new auth/plan/cloud layer is in one block, search `JEEForge v6 — AUTH, CLOUD & PLAN LAYER`.
- `database.rules.json`: Realtime DB rules.
- `backend/`: Express API (`/create-order`, `/verify-payment`, `/razorpay-webhook`, `/ai/chat`, `/health`) and `scripts/set-admin.js`.

## Go-live checklist (do in order)

**Do these first, today:**
1. **Lock the live database now.** v5 runs against public rules. Firebase Console → Realtime Database → Rules → paste `database.rules.json` → Publish. (Until then, anyone can read your users' emails.)
2. Check `/users`, `/jeeforge/questions` and `/jeeforge/notifications` for junk or tampered data. Delete any plans you did not sell.
3. Google Cloud Console → APIs & Services → Credentials → restrict the browser API key (`AIzaSyCc…`) to HTTP referrers (your domain only).

**Firebase setup:**
4. Authentication → Sign-in method → enable **Email/Password** and **Google**.
5. Authentication → Settings → Authorized domains → add your Netlify domain.
6. Done in v6.7: the app uses the dedicated Firebase project `jeeforge-v-8bf02`. If you ever move again, update `JF_CONFIG` (app.js), the CSP (index.html) and netlify.toml.

**Backend:**
7. `cd backend && npm install`, then copy `.env.example` to `.env` and fill it in (service account JSON, Razorpay **live** keys, Groq key).
8. Deploy it (Render, Railway, Fly or Cloud Run). Note the HTTPS URL.
9. In `index.html`, replace `https://api.jeeforge.example` in **two places**: `JF_CONFIG.backendUrl` and the CSP `connect-src`.
10. Razorpay Dashboard → Webhooks → `https://<api>/razorpay-webhook`, with events `payment.captured` and `order.paid`. Put the same secret in `.env`.
11. Make yourself admin: sign up in the app, then run `node scripts/set-admin.js you@email.com`. Sign out and back in.

**Before launch:**
12. Test with Razorpay **test** keys: pay, check the plan appears, refresh, check it persists, and try a second device.
13. Existing v5 users: their accounts were device-only and can't be migrated. Show a one-time "please create an account" notice. Their local practice data is kept under the old username keys.
14. Add a Privacy Policy and Terms (needed for Razorpay KYC and the Play Store if you wrap it as a TWA). You collect emails of students, many under 18.
15. Turn on Firebase **App Check** (reCAPTCHA v3) to stop scripted abuse of Auth and the DB.

## Known limits (honest)
- **Client-side gating can always be bypassed** by someone editing the JS. All 4,300 questions ship inside the HTML, so "paid questions" are not truly protected. What is enforced server-side: AI usage quotas, plan purchases, admin writes and user data. To truly protect premium questions, serve them from the DB with rules like `auth.token.plan` (custom claim), or from a backend endpoint.
- The fallback AI (Pollinations) is used only when no backend is configured. It is a third-party free endpoint with no SLA.
- The 4 MB single HTML file (about 1 MB of it is one base64 PNG at line ~1597) hurts load time on mobile. Split it into `app.js`, `styles.css` and image files and let the service worker cache them. This also lets you drop `'unsafe-inline'` from the CSP later.
- 88 `innerHTML` sinks remain. Most render static or app-authored content. User-typed input (doubts, names) goes through `textContent` or `renderAIResponseSafe`. Review any new sink that renders DB data.

---

# v7.6 security phase log (2026-11-22)

Each line: what changed · how it was tested · what the owner still has to do.

- **3A exam lock (server-enforced).** New DB record `users/{uid}/exam = { exam, changes, setAt }`. Rules: owner-only, created once (changes 0 or 1), one rewrite only from changes 0 → 1, `exam` ∈ JEE_MAIN/JEE_ADV/NEET, `setAt` ≤ server time, no extra fields, no delete. Client: on login the server record overrides the local profile; accounts made before v7.6 are locked to their current exam on first login; `jfRequestExamChange` writes the server first and switches only if the write succeeds. Tests: `cd backend && npm run test:rules` (emulator, 10/10), `node tools/e2e_exam_lock.js` (9/9), backend 45/45, e2e_v7_exam OK (ERR_FAILED lines are now 6: the 3 extra are the exam-lock calls to the blocked Firebase host). **Owner:** publish `database.rules.json` (Console → Realtime Database → Rules, or `firebase deploy --only database` with the new root `firebase.json`).
- **3B premium content gated by the server.** `practice_JEE.json` split into `practice_MAIN.json` (public) + `practice_ADV.json` (gated); same 8,886 questions, checked byte-for-byte as a set. Advanced images moved from `img/a20xx_*` to `img/adv/` (263 files, refs rewritten). New Netlify Edge Function `netlify/edge-functions/gate/` on `/data/pyq/*` + `/api/gate`: verifies the Firebase ID token itself (RS256, Google keys; no service account), reads the user's own server-written `plan` + `exam` with that token, and allows Advanced papers / `practice_ADV` / Advanced images only for plan ≥ Pro (not expired) with a JEE exam, and `practice_JEE_PC` only for Pro NEET. `<img>` loads use a 6-hour HMAC cookie (`Path=/data/pyq; HttpOnly; Secure; SameSite=Strict`, never past plan expiry). Paths are decoded + lower-cased before the check; unknown files under `/data/pyq` are gated by default; any error fails closed. App: gated fetches send the ID token; free users never request gated files; after a downgrade, cached premium files are deleted; the service worker uses network-first for gated paths and drops a cached copy on 401/403. Tests: `backend/test/gate.test.js` (10, incl. forged/expired/wrong-audience tokens, tampered cookies, encoded paths), `tools/e2e_gate.js` (17 checks: free / Pro JEE / Pro NEET / downgrade). Free JEE now loads 11,408 questions instead of 12,216 (the 808 Advanced PYQs are no longer downloaded). **Owner:** (1) set Netlify env var `JF_GATE_SECRET` (random, 32+ chars, e.g. `openssl rand -base64 48`); without it gated files return 503; (2) deploy with Netlify CLI or Git (drag-and-drop does not deploy edge functions); (3) after every deploy run `bash tools/check_live_gate.sh` — it must print ALL OK (it also tests case/encoding tricks that can only be checked on the live CDN).
- **3C plans, payments, quotas, AI.** Already server-side since v6 and re-checked: plan written only by the backend after Razorpay signature check (timing-safe), order owner + amount check, webhook HMAC, server-side expiry, server quotas (`/usage/question`, `/usage/mock`, `/ai/chat`), AI key only on the server (Groq), consent check before AI. **Fixed now:** (1) race — browser `/verify-payment` and the webhook arriving together could both extend the plan; payments are now claimed with an RTDB transaction (test reproduces the old bug and passes with the fix); (2) a failed AI provider call no longer uses up a doubt; (3) per-account AI burst limit (5/min) on top of the daily quota. Tests: backend 57/57. **v7.6.1:** firebase-admin upgraded 12 → 14.5.1 (modular API in server.js + scripts); `npm audit` prod: 0 vulnerabilities; emulator smoke test (claims, ID-token verify, RTDB transaction/update) passes. **Honest limit:** question/PYQ/day counts only bite once the backend is deployed; practice banks ship to the browser, so the daily question limit is a fair-use limit, not DRM. Premium PYQs are the protected part (3B). **Owner:** deploy `backend/` and set its env vars (see `.env.example`), then put its URL in `JF_CONFIG.backendUrl` + CSP.
- **3D CSP without `'unsafe-inline'` for scripts.** All 272 inline handlers (`onclick=` etc.) became `data-onclick=` …; `jf-actions.js` runs them through one delegated listener with a small safe interpreter (calls, literals, `this`/`event`, property assignment, `?.`, `if`, arrow callbacks — no `eval`, no `Function`, `constructor`/`__proto__`/`innerHTML`/`location`/timers blocked). The 3 inline `<script>` blocks moved to `bank-loader.js`, `consent.js`, `parent.js`. `script-src` is now `'self' https://checkout.razorpay.com https://apis.google.com` in both the `<meta>` and the HTTP header. Found and fixed on the way: the **"Report a wrong question" button never worked** (a JSON id with `"` inside a `"`-quoted attribute); code that disabled buttons with `.onclick = null` now also removes `data-onclick`. Tests: `tools/e2e_csp.js` (strict CSP header + meta, real clicks through 6 tabs, 150 actions seen at runtime + 203 literal handlers in the source all parse and name real functions, 0 CSP violations, 0 errors). `style-src 'unsafe-inline'` stays (style attributes; low risk).
- **3D headers.** `netlify.toml`: HSTS 2 years + preload, nosniff, strict referrer, Permissions-Policy (camera/mic/geo/usb off, payment only for Razorpay), `X-Frame-Options: SAMEORIGIN` everywhere (the same-origin `/__/auth/iframe` must stay frameable), and on every page `Content-Security-Policy … frame-ancestors 'none'; upgrade-insecure-requests` + `Cross-Origin-Opener-Policy: same-origin-allow-popups` (Google sign-in popup). Page CSP is not applied to `/__/auth/*` (Firebase's own pages).
- **3D publish only the public site.** Before: `publish = "."` put `backend/` source, `tools/`, `android/release/*.aab`, all handoff/security docs and `database.rules.json` on the public site. Now `node tools/build_site.js` copies an allowlist into `dist/` (refuses keys, `.env`, `.md`, `.aab`, backend, tools), writes `_headers` so every page gets the same CSP, and fails if `practice_JEE.json` would be published. Test: `backend/test/site.test.js`.
- **3D XSS audit.** Unescaped user data fixed: onboarding name input `value="${name}"` and "Your plan is ready, ${name}" (Google display name or typed name). Admin-imported / cloud questions now go through the escaping KaTeX path (`tex:1`) and may only use our own image paths. Already safe and re-checked: toasts (`textContent`), AI answers (`renderAIResponseSafe`, DOM nodes only), admin user list (`_e`), PYQ text (`jfRich`). Test: `tools/e2e_xss.js` pushes marker HTML through name, AI answer and an imported question — 0 elements created (a negative control with the old code fails as expected). With the strict CSP, injected markup can no longer run script either.
- **3D admin.** Admin = Firebase custom claim `admin` only: DB rules (`jeeforge/questions` write, `question_reports`/`new_users` read) and backend `/admin/*` (`isAdmin(req)`) both check it on the server. No change needed.
- **3D logs.** Client error reports and the server `/log` handler scrub JWTs, `?auth=`/`token=` values, emails, phone numbers and long ids (same function both sides; test `backend/test/logscrub.test.js`). Answers are never sent.
- **3D dependencies.** `npm audit` (backend, prod): 8 moderate, all one `uuid` buffer-bounds bug deep inside `firebase-admin@12` (we never call uuid with a buffer → not reachable). Fix needs `firebase-admin@14` (major). **Owner/next phase:** upgrade firebase-admin to 14 and run the backend against the emulator before deploying. KaTeX upgraded 0.16.9 → **0.16.47** (fixes the 2024 KaTeX advisories). Firebase JS SDK 10.12.2. Every vendored file is pinned by sha256 in `tools/vendor-hashes.json`; the build stops if one changes (`node tools/build_site.js --check-vendor`).
- **3D minors.** Parent-consent flow unchanged (DOB sheet; no cloud copy until a parent approves) — still covered by the full sweep (P7 checks).
- **3E + §6 Play build.** TWA project (Bubblewrap): targetSdk 36, versionCode 2 / 7.6.0, start_url `/?src=twa`. Store mode in `jf-store.js` (see PLAY_STORE_LAUNCH.md "v7.6 release"): no prices, buy/upgrade/trial/parent-pay buttons, pricing window or Razorpay in the app; locked features say "🔒 Included in <plan>"; one neutral About row. Store flag moved from localStorage to sessionStorage (before, one app launch hid prices on the website too, because the TWA shares Chrome's storage). Test: `tools/e2e_store.js` (Play build clean in every tab and every buy path; website in the same browser still shows ₹ prices). **Owner:** build + sign the AAB yourself, add the Play **app signing** SHA-256 to `assetlinks.json`, fill the updated Data safety table.

## v7.6 deploy — owner checklist (things code cannot do)

| # | Where | What | Why |
|---|---|---|---|
| 1 | Firebase → Realtime Database → Rules | Publish `database.rules.json` (or `firebase deploy --only database`) | exam lock (3A) |
| 2 | Netlify → Site → Environment variables | `JF_GATE_SECRET` = random 32+ chars (`openssl rand -base64 48`) | premium gate (3B); without it gated files return 503 |
| 3 | Netlify deploys | Deploy with Git or `npx netlify-cli deploy --build --prod` (drag-and-drop does not run the build or edge functions) | dist/ build + edge gate |
| 4 | Your terminal, after each deploy | `bash tools/check_live_gate.sh` → must say ALL OK | proves Advanced files are not public, incl. case/encoding tricks |
| 5 | Google Cloud → Credentials → OAuth web client | origin `https://vjeeforge.netlify.app`, redirect `https://vjeeforge.netlify.app/__/auth/handler` | Google sign-in (Error 400) |
| 6 | Firebase → Authentication → Settings | Authorized domains: `vjeeforge.netlify.app`; turn on **Email enumeration protection**; remove unused sign-in providers | auth hardening |
| 7 | Google Cloud → Credentials → API key | Browser key: HTTP referrers `https://vjeeforge.netlify.app/*` (+ `http://localhost:*/*` for dev). Android: package `com.jeeforge.app` + SHA-1 | key abuse |
| 8 | Firebase → App Check | Web: reCAPTCHA Enterprise (may need the API enabled + billing). Android: Play Integrity once the Play app exists. Start in "monitor", then enforce for Realtime Database | scripted abuse |
| 9 | Netlify → Environment variables (scope **Functions**, tick "secret") | v7.6.1: the backend runs **inside Netlify** at `/v1` — no other host. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (make one: `openssl rand -hex 32`), `GROQ_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON` (Firebase → Project settings → Service accounts → Generate new private key → paste the whole file on one line). Redeploy. `https://<site>/v1/health` must show `{"ok":true}` (503 = a key is missing; Netlify function log names it, never the value) | payments, quotas, AI |
| 10 | Razorpay dashboard → Webhooks | URL `https://<site>/v1/razorpay-webhook`, events `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `payment_link.paid`, same secret as `RAZORPAY_WEBHOOK_SECRET`; Settings → Payment capture → automatic | idempotent activation |
| 11 | Low | Prices didn't match: nudge said ₹149/₹299, plans said ₹99/₹199. "100 questions/day" vs `FREE_DAILY_LIMIT = 20`. | Text made consistent |
| 12 | Low | `getSession` and `openPlanSheet` were each defined twice, and there was dead code (`generateSessionToken`, `isLegacyHash`, `JF_API_KEY`). | Removed |

## Files
- `index.html`: the patched app. The new auth/plan/cloud layer is in one block, search `JEEForge v6 — AUTH, CLOUD & PLAN LAYER`.
- `database.rules.json`: Realtime DB rules.
- `backend/`: Express API (`/create-order`, `/verify-payment`, `/razorpay-webhook`, `/ai/chat`, `/health`) and `scripts/set-admin.js`.

## Go-live checklist (do in order)

**Do these first, today:**
1. **Lock the live database now.** v5 runs against public rules. Firebase Console → Realtime Database → Rules → paste `database.rules.json` → Publish. (Until then, anyone can read your users' emails.)
2. Check `/users`, `/jeeforge/questions` and `/jeeforge/notifications` for junk or tampered data. Delete any plans you did not sell.
3. Google Cloud Console → APIs & Services → Credentials → restrict the browser API key (`AIzaSyCc…`) to HTTP referrers (your domain only).

**Firebase setup:**
4. Authentication → Sign-in method → enable **Email/Password** and **Google**.
5. Authentication → Settings → Authorized domains → add your Netlify domain.
6. Done in v6.7: the app uses the dedicated Firebase project `jeeforge-v-8bf02`. If you ever move again, update `JF_CONFIG` (app.js), the CSP (index.html) and netlify.toml.

**Backend:**
7. `cd backend && npm install`, then copy `.env.example` to `.env` and fill it in (service account JSON, Razorpay **live** keys, Groq key).
8. Deploy it (Render, Railway, Fly or Cloud Run). Note the HTTPS URL.
9. In `index.html`, replace `https://api.jeeforge.example` in **two places**: `JF_CONFIG.backendUrl` and the CSP `connect-src`.
10. Razorpay Dashboard → Webhooks → `https://<api>/razorpay-webhook`, with events `payment.captured` and `order.paid`. Put the same secret in `.env`.
11. Make yourself admin: sign up in the app, then run `node scripts/set-admin.js you@email.com`. Sign out and back in.

**Before launch:**
12. Test with Razorpay **test** keys: pay, check the plan appears, refresh, check it persists, and try a second device.
13. Existing v5 users: their accounts were device-only and can't be migrated. Show a one-time "please create an account" notice. Their local practice data is kept under the old username keys.
14. Add a Privacy Policy and Terms (needed for Razorpay KYC and the Play Store if you wrap it as a TWA). You collect emails of students, many under 18.
15. Turn on Firebase **App Check** (reCAPTCHA v3) to stop scripted abuse of Auth and the DB.

## Known limits (honest)
- **Client-side gating can always be bypassed** by someone editing the JS. All 4,300 questions ship inside the HTML, so "paid questions" are not truly protected. What is enforced server-side: AI usage quotas, plan purchases, admin writes and user data. To truly protect premium questions, serve them from the DB with rules like `auth.token.plan` (custom claim), or from a backend endpoint.
- The fallback AI (Pollinations) is used only when no backend is configured. It is a third-party free endpoint with no SLA.
- The 4 MB single HTML file (about 1 MB of it is one base64 PNG at line ~1597) hurts load time on mobile. Split it into `app.js`, `styles.css` and image files and let the service worker cache them. This also lets you drop `'unsafe-inline'` from the CSP later.
- 88 `innerHTML` sinks remain. Most render static or app-authored content. User-typed input (doubts, names) goes through `textContent` or `renderAIResponseSafe`. Review any new sink that renders DB data.

---

# v7.6 security phase log (2026-11-22)

Each line: what changed · how it was tested · what the owner still has to do.

- **3A exam lock (server-enforced).** New DB record `users/{uid}/exam = { exam, changes, setAt }`. Rules: owner-only, created once (changes 0 or 1), one rewrite only from changes 0 → 1, `exam` ∈ JEE_MAIN/JEE_ADV/NEET, `setAt` ≤ server time, no extra fields, no delete. Client: on login the server record overrides the local profile; accounts made before v7.6 are locked to their current exam on first login; `jfRequestExamChange` writes the server first and switches only if the write succeeds. Tests: `cd backend && npm run test:rules` (emulator, 10/10), `node tools/e2e_exam_lock.js` (9/9), backend 45/45, e2e_v7_exam OK (ERR_FAILED lines are now 6: the 3 extra are the exam-lock calls to the blocked Firebase host). **Owner:** publish `database.rules.json` (Console → Realtime Database → Rules, or `firebase deploy --only database` with the new root `firebase.json`).
- **3B premium content gated by the server.** `practice_JEE.json` split into `practice_MAIN.json` (public) + `practice_ADV.json` (gated); same 8,886 questions, checked byte-for-byte as a set. Advanced images moved from `img/a20xx_*` to `img/adv/` (263 files, refs rewritten). New Netlify Edge Function `netlify/edge-functions/gate/` on `/data/pyq/*` + `/api/gate`: verifies the Firebase ID token itself (RS256, Google keys; no service account), reads the user's own server-written `plan` + `exam` with that token, and allows Advanced papers / `practice_ADV` / Advanced images only for plan ≥ Pro (not expired) with a JEE exam, and `practice_JEE_PC` only for Pro NEET. `<img>` loads use a 6-hour HMAC cookie (`Path=/data/pyq; HttpOnly; Secure; SameSite=Strict`, never past plan expiry). Paths are decoded + lower-cased before the check; unknown files under `/data/pyq` are gated by default; any error fails closed. App: gated fetches send the ID token; free users never request gated files; after a downgrade, cached premium files are deleted; the service worker uses network-first for gated paths and drops a cached copy on 401/403. Tests: `backend/test/gate.test.js` (10, incl. forged/expired/wrong-audience tokens, tampered cookies, encoded paths), `tools/e2e_gate.js` (17 checks: free / Pro JEE / Pro NEET / downgrade). Free JEE now loads 11,408 questions instead of 12,216 (the 808 Advanced PYQs are no longer downloaded). **Owner:** (1) set Netlify env var `JF_GATE_SECRET` (random, 32+ chars, e.g. `openssl rand -base64 48`); without it gated files return 503; (2) deploy with Netlify CLI or Git (drag-and-drop does not deploy edge functions); (3) after every deploy run `bash tools/check_live_gate.sh` — it must print ALL OK (it also tests case/encoding tricks that can only be checked on the live CDN).
- **3C plans, payments, quotas, AI.** Already server-side since v6 and re-checked: plan written only by the backend after Razorpay signature check (timing-safe), order owner + amount check, webhook HMAC, server-side expiry, server quotas (`/usage/question`, `/usage/mock`, `/ai/chat`), AI key only on the server (Groq), consent check before AI. **Fixed now:** (1) race — browser `/verify-payment` and the webhook arriving together could both extend the plan; payments are now claimed with an RTDB transaction (test reproduces the old bug and passes with the fix); (2) a failed AI provider call no longer uses up a doubt; (3) per-account AI burst limit (5/min) on top of the daily quota. Tests: backend 57/57. **v7.6.1:** firebase-admin upgraded 12 → 14.5.1 (modular API in server.js + scripts); `npm audit` prod: 0 vulnerabilities; emulator smoke test (claims, ID-token verify, RTDB transaction/update) passes. **Honest limit:** question/PYQ/day counts only bite once the backend is deployed; practice banks ship to the browser, so the daily question limit is a fair-use limit, not DRM. Premium PYQs are the protected part (3B). **Owner:** deploy `backend/` and set its env vars (see `.env.example`), then put its URL in `JF_CONFIG.backendUrl` + CSP.
- **3D CSP without `'unsafe-inline'` for scripts.** All 272 inline handlers (`onclick=` etc.) became `data-onclick=` …; `jf-actions.js` runs them through one delegated listener with a small safe interpreter (calls, literals, `this`/`event`, property assignment, `?.`, `if`, arrow callbacks — no `eval`, no `Function`, `constructor`/`__proto__`/`innerHTML`/`location`/timers blocked). The 3 inline `<script>` blocks moved to `bank-loader.js`, `consent.js`, `parent.js`. `script-src` is now `'self' https://checkout.razorpay.com https://apis.google.com` in both the `<meta>` and the HTTP header. Found and fixed on the way: the **"Report a wrong question" button never worked** (a JSON id with `"` inside a `"`-quoted attribute); code that disabled buttons with `.onclick = null` now also removes `data-onclick`. Tests: `tools/e2e_csp.js` (strict CSP header + meta, real clicks through 6 tabs, 150 actions seen at runtime + 203 literal handlers in the source all parse and name real functions, 0 CSP violations, 0 errors). `style-src 'unsafe-inline'` stays (style attributes; low risk).
- **3D headers.** `netlify.toml`: HSTS 2 years + preload, nosniff, strict referrer, Permissions-Policy (camera/mic/geo/usb off, payment only for Razorpay), `X-Frame-Options: SAMEORIGIN` everywhere (the same-origin `/__/auth/iframe` must stay frameable), and on every page `Content-Security-Policy … frame-ancestors 'none'; upgrade-insecure-requests` + `Cross-Origin-Opener-Policy: same-origin-allow-popups` (Google sign-in popup). Page CSP is not applied to `/__/auth/*` (Firebase's own pages).
- **3D publish only the public site.** Before: `publish = "."` put `backend/` source, `tools/`, `android/release/*.aab`, all handoff/security docs and `database.rules.json` on the public site. Now `node tools/build_site.js` copies an allowlist into `dist/` (refuses keys, `.env`, `.md`, `.aab`, backend, tools), writes `_headers` so every page gets the same CSP, and fails if `practice_JEE.json` would be published. Test: `backend/test/site.test.js`.
- **3D XSS audit.** Unescaped user data fixed: onboarding name input `value="${name}"` and "Your plan is ready, ${name}" (Google display name or typed name). Admin-imported / cloud questions now go through the escaping KaTeX path (`tex:1`) and may only use our own image paths. Already safe and re-checked: toasts (`textContent`), AI answers (`renderAIResponseSafe`, DOM nodes only), admin user list (`_e`), PYQ text (`jfRich`). Test: `tools/e2e_xss.js` pushes marker HTML through name, AI answer and an imported question — 0 elements created (a negative control with the old code fails as expected). With the strict CSP, injected markup can no longer run script either.
- **3D admin.** Admin = Firebase custom claim `admin` only: DB rules (`jeeforge/questions` write, `question_reports`/`new_users` read) and backend `/admin/*` (`isAdmin(req)`) both check it on the server. No change needed.
- **3D logs.** Client error reports and the server `/log` handler scrub JWTs, `?auth=`/`token=` values, emails, phone numbers and long ids (same function both sides; test `backend/test/logscrub.test.js`). Answers are never sent.
- **3D dependencies.** `npm audit` (backend, prod): 8 moderate, all one `uuid` buffer-bounds bug deep inside `firebase-admin@12` (we never call uuid with a buffer → not reachable). Fix needs `firebase-admin@14` (major). **Owner/next phase:** upgrade firebase-admin to 14 and run the backend against the emulator before deploying. KaTeX upgraded 0.16.9 → **0.16.47** (fixes the 2024 KaTeX advisories). Firebase JS SDK 10.12.2. Every vendored file is pinned by sha256 in `tools/vendor-hashes.json`; the build stops if one changes (`node tools/build_site.js --check-vendor`).
- **3D minors.** Parent-consent flow unchanged (DOB sheet; no cloud copy until a parent approves) — still covered by the full sweep (P7 checks).
- **3E + §6 Play build.** TWA project (Bubblewrap): targetSdk 36, versionCode 2 / 7.6.0, start_url `/?src=twa`. Store mode in `jf-store.js` (see PLAY_STORE_LAUNCH.md "v7.6 release"): no prices, buy/upgrade/trial/parent-pay buttons, pricing window or Razorpay in the app; locked features say "🔒 Included in <plan>"; one neutral About row. Store flag moved from localStorage to sessionStorage (before, one app launch hid prices on the website too, because the TWA shares Chrome's storage). Test: `tools/e2e_store.js` (Play build clean in every tab and every buy path; website in the same browser still shows ₹ prices). **Owner:** build + sign the AAB yourself, add the Play **app signing** SHA-256 to `assetlinks.json`, fill the updated Data safety table.

## v7.6 deploy — owner checklist (things code cannot do)

| # | Where | What | Why |
|---|---|---|---|
| 1 | Firebase → Realtime Database → Rules | Publish `database.rules.json` (or `firebase deploy --only database`) | exam lock (3A) |
| 2 | Netlify → Site → Environment variables | `JF_GATE_SECRET` = random 32+ chars (`openssl rand -base64 48`) | premium gate (3B); without it gated files return 503 |
| 3 | Netlify deploys | Deploy with Git or `npx netlify-cli deploy --build --prod` (drag-and-drop does not run the build or edge functions) | dist/ build + edge gate |
| 4 | Your terminal, after each deploy | `bash tools/check_live_gate.sh` → must say ALL OK | proves Advanced files are not public, incl. case/encoding tricks |
| 5 | Google Cloud → Credentials → OAuth web client | origin `https://vjeeforge.netlify.app`, redirect `https://vjeeforge.netlify.app/__/auth/handler` | Google sign-in (Error 400) |
| 6 | Firebase → Authentication → Settings | Authorized domains: `vjeeforge.netlify.app`; turn on **Email enumeration protection**; remove unused sign-in providers | auth hardening |
| 7 | Google Cloud → Credentials → API key | Browser key: HTTP referrers `https://vjeeforge.netlify.app/*` (+ `http://localhost:*/*` for dev). Android: package `com.jeeforge.app` + SHA-1 | key abuse |
| 8 | Firebase → App Check | Web: reCAPTCHA Enterprise (may need the API enabled + billing). Android: Play Integrity once the Play app exists. Start in "monitor", then enforce for Realtime Database | scripted abuse |
| 9 | Backend host | Deploy `backend/`, fill `.env` from `.env.example` (Razorpay live keys, webhook secret, service account JSON, Groq key); put its URL in `JF_CONFIG.backendUrl` **and** the CSP (`netlify.toml` + `index.html` meta) | payments, quotas, AI |
| 10 | Razorpay dashboard | Webhook `https://<api>/razorpay-webhook` with the same secret; auto-capture on | idempotent activation |
| 11 | Your terminal | `node backend/scripts/set-admin.js you@email.com` once | admin claim |
| 12 | Play Console | Build/sign AAB, add app-signing SHA-256 to assetlinks, Data safety (updated table), content rating, target audience 13+ with parental consent, privacy URL `/privacy.html`, deletion URL `/delete-account.html` | release |
| 13 | Before release | Re-check Google Play Payments policy | rules change |
