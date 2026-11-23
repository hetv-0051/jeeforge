# JEEForge v6.5: Launch checklist (all 7 audit phases done)

## 1. Replace the placeholders
- [ ] `https://api.jeeforge.example` → your backend URL, in **4 places**: `app.js` (`JF_CONFIG.backendUrl`), `index.html` (CSP `connect-src`), `consent.html` and `parent.html` (`<meta name="jf-api">`).
- [ ] `privacy.html`, `terms.html`, `delete-account.html` and `consent.html`: fill in `SUPPORT_EMAIL`, `EFFECTIVE_DATE`, `GRIEVANCE_OFFICER_NAME` and `JURISDICTION_CITY`.

## 2. Backend (Render, Railway or Cloud Run)
- [ ] `cd backend && npm install && npm test` (44 tests).
- [ ] Set the `.env` values from `.env.example`, including `PUBLIC_SITE_URL` and `ALLOWED_ORIGINS`.
- [ ] Razorpay: turn on **auto-capture**. Add a webhook to `/razorpay-webhook` with these events: payment.captured, order.paid, payment.failed, refund.processed, payment_link.paid.
- [ ] If you have old Plus buyers, run `npm run migrate:plus-to-basic` once.
- [ ] Run `node scripts/set-admin.js you@email.com` (owner: full student list + CSV in Admin).
- [ ] For each team member: `node scripts/set-role.js them@email.com partner` (counts only, no student personal data). Remove with `... none`.

## 3. Firebase
- [ ] Publish `database.rules.json`.
- [ ] Turn on Email/Password and Google sign-in, and add your Netlify domain as an authorized domain.
- [ ] Add `https://<site>/__/auth/handler` to the OAuth client's redirect URIs.
- [ ] Restrict the API key to your domain. Turn on App Check.
- [x] Moved to the dedicated Firebase project `jeeforge-v-8bf02` (v6.7).

## 4. Website (Netlify)
- [ ] Run `python3 tools/split.py --sw-only` (this regenerates `sw.js` after any edit).
- [ ] Deploy every file except `backend/`, `android/`, `tools/`, `store-listing/`, `audit/` and `*.md`.

## 5. Play Store
- [ ] Follow `PLAY_STORE_LAUNCH.md`. The `.aab` does not need a rebuild, because the app loads the live site.
- [ ] Retake the store screenshots on the deployed site with real progress (the current ones show an empty account).
- [ ] Start the closed test (12+ testers for 14 days) now so you can launch before JEE Main Session 1 on 22 January 2027.

## 6. Content work (needs a subject teacher, not code)
See `PHASE4_NOTES.md`: chapter map, numerical and multi-correct questions, 304 short solutions, 15 duplicate-option questions.
