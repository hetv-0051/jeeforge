# JEEForge — HANDOFF v8.0 (native Android app, Google Play payments, pinned bottom bar, phone reminders)
Date: 2026-11-25. Builds on `HANDOFF_v7.9.md` (rules §0 of `HANDOFF_v7.6.md` still apply). Branch: `v7.7-play-app`.
Live site (`main`) is still v7.8 until this branch is merged. Owner steps to launch: **`ROADMAP.md` §2**; every key and
where to get it: **`SETUP_KEYS.md`**.

## 1. Owner feedback → what changed
| Feedback | Answer / change |
|---|---|
| "Pro exam pass 2027 and 2028 have the same ₹1,199" | They don't: Pro is ₹1,199 (2027) and **₹1,999 (2028)**. ₹1,199 appears twice because **Plus 2028** (₹1,199) costs the same as **Pro 2027**. Both 2028 passes cost more than the 2027 ones (Plus 699 → 1,199, Pro 1,199 → 1,999). Prices unchanged; say if you want Plus 2028 moved off ₹1,199. |
| "The app is just a web view; make it an Android app; free things in the app, paid things on the server; some offline" | New native app (§2). The free study files are packed in the APK (4.9 MB, 82 files) and open offline; past papers, their images, concept notes and JEE Advanced stay on the server behind the plan gate. |
| "I didn't see any pricing; how do users pay?" | In the app: **Google Play Billing** with Play's prices, checked by the server (§3). On the website: Razorpay `/plans` (unchanged). |
| "Keep the navigation bar always at the footer" | `.bottom-nav-wrap` is now `position:fixed` to the viewport (it was `sticky` inside a wrapper of its own height, so it sat at the end of each page: on Home at 1,610 px of a 900 px screen). Full-screen tests/pop-ups still cover it. |
| "I didn't see any daily reminder settings" | The row was hidden until 3 Firebase values were set. Now: in the app the reminder runs **on the phone** (no setup); on the website the row always shows and explains it works in the Android app until web push is set up. |
| "Roadmap" / "improve it to be the market leader" | `ROADMAP.md`. Added widget, shortcuts, Play rating card, native share, Back button (§2). |

## 2. The Android app (`android/project`, Java, versionName 8.0.0, versionCode 6)
Replaces the Trusted Web Activity (bubblewrap files and `androidbrowserhelper` removed). One Activity with a WebView
that shows JEEForge's own pages:
- **Free files from inside the APK** (`WebAssets`): requests to `https://jeeforge.netlify.app/<file>` are answered from
  `assets/www` when the file is packed (allowlist = `asset-manifest.json`, path rules in `PathRules`, unit-tested).
  Everything else goes to the network: `/data/pyq/**` (edge-gated paid content and PYQ images), `/v1` API, Firebase
  auth pages. The page keeps the real origin, so Firebase, cookies and the plan gate work unchanged.
- **What is packed** (`tools/app_manifest.js`): every file in `dist/` except `data/pyq/**`, `sw.js`, `plans.html`,
  `_headers`, `.well-known/`. Gradle runs `tools/build_android_assets.js` before every build (needs Node).
- **Updates without a Play release** (`ContentUpdater`): the site publishes `/app-manifest.json` (sha256 of every packed
  file, build time, `minNative`). The app downloads only changed files, checks each sha256, and switches at the next
  start. It never moves to an older build, a build for newer Android code (`MIN_NATIVE` in `tools/app_manifest.js`;
  raise it when web code needs new Android code), or a build without `jf-native.js` (so the v7.x live site cannot
  replace v8 files).
- **Bridge** (`Bridge.java` ↔ `jf-native.js`): `androidx.webkit` WebMessageListener named `JFNativeBridge`, allowed
  only for `https://jeeforge.netlify.app` main-frame pages. Commands: hello, signInGoogle, signOutGoogle, products, buy,
  restore, reminderSet/Off, practised, widget, share, theme, review.
- **Google sign-in** (`GoogleAuth`): Credential Manager "Sign in with Google" → ID token → Firebase
  `signInWithCredential` (Google blocks its web sign-in inside apps). Needs `JF_CONFIG.googleWebClientId` + SHA-1s in
  Firebase (ROADMAP step 4). Without it, the app says to use email.
- **Daily reminder** (`Reminders`, `ReminderReceiver`, `BootReceiver`): inexact daily alarm (±10 min, no special
  permission), shown only if the page did not report practice today (phone's local date); asks for notification
  permission on Android 13+; re-armed after reboot/update/time change. Tap → Today's 10.
- **Home-screen widget** (`TodayWidget`): streak + today's 10 progress (resets at the IST day change). Tap → Today's 10.
- **App shortcuts** (long-press icon): Today's 10, Mini mock, Mistakes (`?go=`).
- **Back button**: closes the top sheet / pop-up / full-screen page, finishes a practice set, goes Home, then leaves
  the app (`jfNativeBack`). During a mock test it says to use "Submit Test". Uses `OnBackInvokedCallback` on Android 13+.
- **Other**: edge-to-edge with insets (status bar, nav bar, keyboard), status/nav bar follow the app's dark mode, share
  sheet for `navigator.share`, `VIBRATE` for answer feedback, external links open outside, the website `/plans` page
  opens the in-app plans instead, text size follows the phone up to 130%, renderer crash → restart instead of crash.
- **Play rating card**: Google Play's in-app review, only when today's 10 is finished on a 5+ day streak, at most every
  90 days (Google limits it further).
- No service worker in the app (`app.js` unregisters any). `JF_NATIVE_APP` (app.js) = the bridge is present; it also
  turns on store mode.

## 3. Payments in the app: Google Play Billing
- **One-time products** at the website prices (owner sets them in Play Console): `plus_month`, `plus_pass`,
  `plus_pass_next`, `pro_month`, `pro_pass`, `pro_pass_next`, `parent_month`, `parent_pass`, `parent_pass_next`
  (`plans.config.json` → `play.products` maps each to plan/add-on + term). Monthly = 30 days, no auto-renewal (same as
  the website).
- **App** (`PlayBilling`): loads Play's localized prices; buys with `obfuscatedAccountId = sha256(Firebase uid)`; passes
  Google's purchase token to the page; "restore" re-sends unconsumed purchases (e.g. the app closed mid-purchase).
- **Page** (`jf-native.js`): the pricing window shows Play's prices (`jfPriceOf` hook in `jf-ui.js`; the website is
  unchanged); before Play opens it asks `/quote` (same rules as the website); after a purchase it calls `/play/verify`
  and refreshes the plan. Other ₹ amounts (website prices) are removed from text in the app; "Ask a parent to pay" and
  Razorpay never appear in the app.
- **Server** (`backend/lib/play.js`, routes `POST /play/verify`, `POST /play/rtdn`): asks Google (Android Publisher
  API, service-account JWT, no new npm packages) whether the token is a paid purchase of that product by this account;
  grants with the website rules (`planAfterPayment`, `addonAfterPayment`); on Plus → Pro the unused Plus value becomes
  extra Pro days (Google charges full price); then **consumes** the purchase so next season's pass can be bought.
  Refused purchases (e.g. a lower plan while a higher one is active) are never consumed or acknowledged → Google refunds
  them after 3 days. One token = one account. Refunds/chargebacks: Pub/Sub push to `/play/rtdn?token=` → plan or
  add-on from that purchase revoked. Records: `playPurchases/{sha256(token)}` (server-only in `database.rules.json`).
- Env: `PLAY_SERVICE_ACCOUNT_JSON` (optional; else the Firebase service account), `PLAY_RTDN_TOKEN`.

## 4. Files
- New: `jf-native.js`, `backend/lib/play.js`, `backend/test/play.test.js`, `tools/app_manifest.js`,
  `tools/build_android_assets.js`, `tools/e2e_native.js`, `ROADMAP.md`, Android sources `MainActivity`, `Bridge`,
  `WebAssets`, `PathRules`, `ContentUpdater`, `PlayBilling`, `GoogleAuth`, `Reminders`, `ReminderReceiver`,
  `BootReceiver`, `TodayWidget`, `PathRulesTest`, resources (themes, widget, shortcuts, icons).
- Changed: `styles.css` (pinned bottom bar), `app.js` (`JF_NATIVE_APP`, `googleWebClientId`, no SW in app, plan sheet
  in the app), `jf-ui.js` (price hook), `jf-store.js` (app branch; ₹/month regex fix), `jf-remind.js` (phone reminder,
  row always visible), `index.html` (+`jf-native.js`), `tools/build_site.js` (+`app-manifest.json`), `tools/split.py`,
  `backend/app.js`, `backend/netlify-handler.js`, `backend/plans.config.json` (+`play`), `plans.json`,
  `database.rules.json` (+`playPurchases`), `tools/fbmock.js`, `tools/e2e_next.js`, `tools/run_all_tests.sh`,
  `backend/test-rules/rules.test.js`, Android `build.gradle` / manifest / `.gitignore`.
- Removed: TWA files (`twa-manifest.json`, `LauncherActivity`, `DelegationService`, `Application`, file-provider xml).

## 5. Tests
- `bash tools/run_all_tests.sh`: **ALL TESTS PASSED**, 20 groups (backend unit 86, DB rules 12). New: backend `play.test.js` (9),
  `e2e android app v8.0` (39 checks: app detection, no SW, Google sign-in, pinned bar, phone reminder, practised +
  widget, rating card, Play prices for every term, buy → quote → Play → `/play/verify`, restore, ₹ stripping, Back,
  shortcuts, share, theme, sign-out; and the website stays unchanged). DB rules: `playPurchases` server-only.
- Android: `./gradlew assembleDebug testDebugUnitTest bundleRelease` builds (R8 on for release); `PathRulesTest` 4/4.
- **Not tested here:** the app on a real phone or emulator (this sandbox has no Android emulator). ROADMAP step 8 is the
  checklist.
