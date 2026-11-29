# JEEForge payments — how it works, how to set it up, how to test it (v8.1)

Two ways to pay, one set of rules. The app always uses **Google Play Billing** (Google requires it for digital plans
sold inside an Android app). The website uses **Razorpay**. In both cases **the server decides**: nothing unlocks
because the phone says so.

Plans and prices live in one file: `backend/plans.config.json` (Plus / Pro, monthly or exam pass 2027 / 2028,
Parent add-on; the `play.products` part maps each Google Play product id to a plan and term).

## 1. In the app — Google Play Billing

```
Student taps "Get Plus"            app (jf-native.js)                Android (PlayBilling.java)        Google Play            our server (backend)
   │                                   │                                  │                               │                       │
   ├─ plan sheet shows Play prices ◄───┤ products [9 ids] ───────────────►│ queryProductDetails ─────────►│                       │
   │                                   │                                  │◄──────── localized prices ────┤                       │
   ├─ tap "Get Plus · ₹699" ──────────►│ POST /quote (same rules as web) ─────────────────────────────────────────────────────────►│ ok / "you already have Pro"
   │                                   │ buy {id, account=sha256(uid)} ──►│ launchBillingFlow ───────────►│ Google's purchase sheet
   │                                   │                                  │◄── purchase token (PURCHASED) ┤
   │                                   │◄── event "purchase" {token} ─────┤                               │                       │
   │                                   │ POST /play/verify {productId, purchaseToken} ───────────────────────────────────────────►│ asks Google: is this token
   │                                   │                                  │                               │◄──── paid, by whom? ──┤ (Android Publisher API)
   │                                   │                                  │                               │──── yes, account ok ─►│ grant plan (same rules as web)
   │                                   │                                  │                               │◄────── consume ───────┤ record playPurchases/{sha256(token)}
   │◄─ "Plus is active" ───────────────┤◄────────────────────────────────────────────────────────────── {success, plan} ─────────┤
```
- **Account binding**: the purchase carries `sha256(Firebase uid)`; the server refuses a token bought from another account.
- **One token = one grant**: retries and two phones racing are safe (`playPurchases/…` claim).
- **Pending** (UPI collect, slow card): the app says "pending"; the plan unlocks when Google confirms. Purchases the app
  did not finish are re-sent at the next start (`restore`).
- **Upgrade Plus → Pro**: Google charges the full Pro price, so the unused Plus value becomes extra Pro days.
- **Refused** (e.g. buying Plus while Pro is active): never consumed → Google refunds it automatically within 3 days.
- **Refunds / chargebacks**: Google sends a Real-time developer notification to `/v1/play/rtdn` → the plan or add-on
  from that purchase is removed.
- **Test purchases** (Play licence testers, Google test cards) are recorded `test: true` and **never counted as revenue**
  on the admin dashboard.

## 2. On the website — Razorpay
`/create-order` (server makes a Razorpay order for the exact amount) → Razorpay Checkout → `/verify-payment`
(HMAC signature checked) → plan granted. The webhook `/v1/razorpay-webhook` (signature, 3-day replay window, each
event once) also grants it if the browser closed, and handles refunds (`refund.processed` → plan removed).
"Ask a parent to pay" sends a Razorpay payment link (`payment_link.paid`).

## 3. Testing without real money

| Where you test | What the student sees | How it is checked |
|---|---|---|
| **Test APK** (`android/release/JEEForge-8.1.0-test.apk`, side-loaded) | A **pretend Google Play** sheet (marked "TEST BUILD"), with Google's three test payment methods: *Test card, always approves* → plan unlocks · *Test card, always declines* → "payment did not go through" · *Slow test card, approves after a few minutes* → "pending", then unlocks (shortened to 20 s) | The server accepts these `sandbox_…` tokens **only** when `PLAY_SANDBOX=on` **and** the account is a tester; then exactly the real rules run (upgrade credit, refused lower plans, add-ons, records), marked test |
| **Play internal / closed test** (installed from Play) | The **real Google Play** sheet; licence testers see Google's test cards | Real `/play/verify` with Google; Google marks the purchase as a test (`purchaseType 0`) |
| **Website, Razorpay Test mode** | Razorpay Checkout with test card / test UPI | Real flow with `rzp_test_…` keys |

**Testers get Pro**: everyone on your tester list (`TESTER_EMAILS` and/or Admin → Testers) gets Pro for 30 days at
sign-in (renewed automatically; a real paid plan is never replaced; email must be verified — Google sign-in is).
Profile → **🧪 Test tools** lets a tester switch their own plan to Free / Plus / Pro to try buying again.

## 4. Setup checklist (owner)
1. **Netlify env (Functions)**: `FIREBASE_SERVICE_ACCOUNT_JSON`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `RAZORPAY_WEBHOOK_SECRET`, `PLAY_RTDN_TOKEN`, and for testing: `TESTER_EMAILS` (comma-separated) and `PLAY_SANDBOX=on`.
   **Turn `PLAY_SANDBOX` off (empty) when the closed test ends.**
2. **Razorpay**: KYC → API keys (test first) → webhook `https://jeeforge.netlify.app/v1/razorpay-webhook` with events
   `payment.captured, order.paid, payment.failed, refund.processed, payment_link.paid`.
3. **Play Console** (after the first AAB upload to a testing track): Monetize → Products → One-time products → create
   `plus_month plus_pass plus_pass_next pro_month pro_pass pro_pass_next parent_month parent_pass parent_pass_next`
   with prices; activate them.
4. **Server can check Play purchases**: Play Console → Users and permissions → invite the service account email
   (`client_email` in `FIREBASE_SERVICE_ACCOUNT_JSON`) with *View financial data* + *Manage orders*; enable the
   *Google Play Android Developer API* in that Google Cloud project.
5. **Refunds reach us**: Play Console → Monetization setup → Real-time developer notifications → Pub/Sub topic with a
   push subscription to `https://jeeforge.netlify.app/v1/play/rtdn?token=<PLAY_RTDN_TOKEN>` (voided purchases on).
6. **Licence testers**: Play Console → Settings → License testing → add the tester emails (same as `TESTER_EMAILS`).
7. Test in this order: test APK (pretend Play, all three cards) → website Razorpay test mode → Play internal test with
   licence testers (real Play sheet) → switch Razorpay to live keys and add the live webhook.

## 5. Where the code is
`backend/lib/play.js` (Play verify, consume, RTDN, sandbox) · `backend/lib/billing.js` + `plans.js` (Razorpay, plan
rules, upgrade credit) · `backend/lib/testers.js` (tester list, test tools) · `jf-native.js` (app side) ·
`android/…/PlayBilling.java` (real Play) · `FakeBilling.java` (test APK only) · tests: `backend/test/play.test.js`,
`billing.test.js`, `testers.test.js`, `tools/e2e_native.js`, `tools/e2e_testbuild.js`, `tools/e2e_pricing.js`.
