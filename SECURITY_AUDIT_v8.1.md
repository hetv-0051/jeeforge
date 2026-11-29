# JEEForge security audit v8.1 (29 Nov 2026)

Scope: backend API (`backend/app.js` + `lib/`), Firebase Realtime Database rules, Netlify edge gate, web pages (CSP,
XSS), Android app. Method: route-by-route reading, then a test for every finding (all in `bash tools/run_all_tests.sh`).

## Findings and fixes

| # | Area | Finding | Severity | Fix (v8.1) | Test |
|---|---|---|---|---|---|
| 1 | API errors | A request body over 32 kB or with broken JSON got **500** and was logged as a server error (log noise; hides real errors) | Low | Error handler answers **413 / 400**, no log entry | `backend/test/security.test.js` |
| 2 | Razorpay webhook | No replay window, and no per-event dedupe (handlers were idempotent, so no money impact) | Low | Signed events older than **3 days** ignored; each `x-razorpay-event-id` processed **once** (`webhookEvents/`, server-only) | `security.test.js` |
| 3 | Webhooks | `/razorpay-webhook`, `/whatsapp/webhook` (new) were registered before the general limiter: no rate limit; `/play/rtdn` shared the 60/min limit with users | Low | Own limiter, 300/min per sender IP, on all three | `security.test.js` (limiter), `whatsapp.test.js` |
| 4 | Dependencies | Ranges (`^`) in `backend/package.json` | Info | **Pinned exact versions** (cors 2.8.6, dotenv 16.6.1, express 4.22.3, express-rate-limit 7.5.1, firebase-admin 14.5.1, helmet 8.3.0, razorpay 2.9.8, serverless-http 3.2.0). `npm audit --omit=dev`: **0 vulnerabilities** | — |
| 5 | DB rules | Each server-only path was tested by hand; a new path could be added untested | Medium (process) | Rules test now loops over **every** top-level server-only path + every server-written `users/{uid}` child (plan, addons, reminder, details, parent, age) | `backend/test-rules/rules.test.js` (emulator) |
| 6 | Edge gate | Path tricks covered: `..`, `%2E%2E`, `//`, case. Untested: `./`, `\`, `%2F`, trailing `.`/`/`, `;x`, `%00`, `%4A` | Info | No change needed: all fail closed. Added as "never public" cases | `backend/test/gate.test.js` |
| 7 | Android | WebView links: every `https://jeeforge.netlify.app` path opened the app, incl. Google sign-in pages | Low | App links only for `/` and `/index.html`; `usesCleartextTraffic="false"` | `tools/e2e_appsignin.js` (static checks) |
| 8 | New features | App sign-in fallback, WhatsApp opt-in, admin dashboard | — | Designed with: one-time codes + nonce (no login CSRF), encrypted phone/link (AES-256-GCM), signed webhook, admin claim on every route + audit log | `appauth.test.js`, `whatsapp.test.js`, `admindash.test.js`, `e2e_admin.js` |

## Checked and fine (no change)

- **Every signed-in route** refuses a missing or forged ID token with 401; error bodies never contain stacks (`security.test.js` loops over 34 routes). Tokens are checked with `verifyIdToken(token, checkRevoked = true)`.
- **Admin**: `admin` custom claim checked on the server for every `/admin/*` route (partners get counts only from `/admin/summary`); writes audited to `adminLog/` (server-only, admin-readable).
- **Input validation**: JSON limit 32 kB; plan / term / product ids from fixed lists; question ids sanitised; AI chat: 6 messages × 1,500 chars, roles whitelisted; student details validated (`lib/details.js`); phone numbers parsed strictly.
- **Payments**: Razorpay signature (HMAC-SHA256, timing-safe compare); amount and currency checked against the order; Google Play purchases verified with Google, bound to `sha256(uid)`, one token = one account, refunds revoke (RTDN token compared timing-safe).
- **/log**: client text scrubbed of tokens, emails, phone numbers, long ids before logging (`security.test.js`).
- **CORS**: only the site's own origin (and deploy previews) can read API responses. **Helmet** headers (nosniff, HSTS, no `x-powered-by`).
- **Web**: strict CSP from `netlify.toml` applied to every page incl. the new `app-signin` and `admin` pages (`dist/_headers`); no inline scripts or inline event handlers in any `.html` file; user text (names, reports, AI output, imported questions, admin page) escaped (`e2e_xss.js`, `e2e_admin.js`).
- **Android**: no `addJavascriptInterface` (WebMessageListener only for `https://jeeforge.netlify.app`, main frame); file and content access off; mixed content never; WebView debugging only in debug builds; `allowBackup=false`; R8 + resource shrinking in release; only the launcher activity is exported; all PendingIntents `FLAG_IMMUTABLE`; app updates checked by sha256 + `minNative`.

## Considered, not done (and why)

- **Play Integrity API** (optional in the handoff): not added. Paid content is never unlocked by the app itself. The
  server checks every Play purchase with Google, and the edge gate checks the plan for every paid file, so a modified
  APK cannot unlock anything. Integrity would mainly block emulators and rooted phones, which hurts real students.
  Revisit if abuse shows up in the admin dashboard, e.g. many accounts from one device.
- **Certificate pinning**: not recommended. Netlify rotates certificates; a pin would break the app.
- **RTDN authentication**: the Pub/Sub push uses a secret token in the URL (`?token=`). Stronger option for later:
  Pub/Sub push with an OIDC token, verified by the server.
- **Admin dashboard scale**: `/admin/dashboard` reads the whole `users` tree (60 s cache). Fine for the first few
  thousand students; move to a nightly aggregate before that (noted in `backend/lib/admin.js`).
