# JEEForge — road to launch
Updated 29 Nov 2026 (v8.1, branch `v7.7-play-app`). Technical details: `HANDOFF_v8.1.md` (and `HANDOFF_v8.0.md`).

## 1. Where we are
| Area | Status |
|---|---|
| Study app (practice, Today's 10, mocks, mini mocks, PYQs, notes, analytics, XP, streak, AI doubts) | ✅ Built and tested |
| Simple start (Google in one tap, exam + class, welcome) and kinder free limit | ✅ Live (v7.8) |
| Pricing: Free · Plus · Pro · Parent add-on, monthly or exam pass 2027 / 2028 | ✅ Built (v7.9), not live yet |
| **Android app: real app, not a website wrapper** (free study packed inside, works offline) | ✅ Built (v8.0), needs a test on a real phone |
| **Payments inside the app with Google Play** (server checks every purchase) | ✅ Built (v8.0), needs Play Console products |
| Payments on the website (Razorpay) | ✅ Built, needs Razorpay keys on Netlify |
| Bottom bar always at the foot of the screen | ✅ Fixed (v8.0) |
| Daily reminder | ✅ App: on the phone itself, no setup. Website: needs 3 Firebase values |
| Home-screen widget, app shortcuts, Back button, Play rating card | ✅ Built (v8.0) |
| Backend on Netlify (`/v1`) | ⚠️ Answers "Backend not configured yet" until you add the keys (step 3) |
| Google sign-in in the app (phone picker + Chrome fallback) | ✅ Built (v8.1), needs the SHA-1s in Firebase (step 4) |
| Official syllabus: every question tagged chapter + topic, topic practice, 0 missing topics | ✅ Built (v8.1); thin topics listed in `audit/syllabus_coverage.md` |
| Parent report on WhatsApp | ✅ "Send on WhatsApp" works now; automatic weekly message needs WhatsApp Business keys (optional) |
| Admin dashboard (`/admin.html`) | ✅ Built (v8.1), needs your admin claim (`set-admin.js`) |
| Opens fast (start time) | ✅ v8.1: main screen in ≈ 1–2 s on a slow CPU (was 3 s) |
| Automated tests | ✅ All suites pass, 27 groups (see `HANDOFF_v8.1.md`) |

## 2. Left before launch — only you can do these (in this order)
Every key and account, with where to get it: **`SETUP_KEYS.md`**.
1. **Deploy.** Say "deploy" and I move `main` to this branch; Netlify puts it live in about 2 minutes.
2. **Firebase → Realtime Database → Rules:** paste `database.rules.json` and publish (changed again in v8.1: new server-only paths).
3. **Netlify → Site settings → Environment variables (Functions):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
   `RAZORPAY_WEBHOOK_SECRET`, `GROQ_API_KEY`, `FIREBASE_SERVICE_ACCOUNT_JSON`, and new: `PLAY_RTDN_TOKEN` (any long random
   text you make up). Without these there are no payments, AI, server limits or purchase checks.
4. **Google sign-in in the app** (v8.1: Web client ID is set in `app.js`; if the phone picker fails the app now signs in
   through Chrome instead):
   1. Firebase console → Project settings → Your apps → **Add app → Android**, package `com.jeeforge.app`.
   2. Add these SHA-1 fingerprints: your upload key, Play's app-signing key (Play Console → App integrity → App signing),
      the v8.0 test APK `F6:7A:42:CD:58:7B:EC:3C:9C:D7:0F:0B:2A:59:B3:6D:D6:95:2D:82`, and the **v8.1 test APK**
      `C3:F4:C9:C4:2B:BD:09:69:54:19:0E:5E:B7:87:85:36:16:EC:21:9D` (each session's debug key differs).
   3. For the Chrome fallback: Firebase → Authentication → Settings → **Authorized domains** has `jeeforge.netlify.app`,
      and Google Cloud → APIs & Services → Credentials → the Web client (886813888833-3mq3…) → **Authorized redirect URIs**
      has `https://jeeforge.netlify.app/__/auth/handler` (same as the v7.7 app needed).
5. **Google Play products** (Play Console → Monetize with Play → Products → One-time products). Create these 9 IDs. The
   prices are your call; the table shows the website prices.
   | Product ID | What it unlocks | Website price |
   |---|---|---|
   | `plus_month` | Plus, 30 days | ₹99 |
   | `plus_pass` | Plus till 31 May 2027 | ₹699 |
   | `plus_pass_next` | Plus till 31 May 2028 | ₹1,199 |
   | `pro_month` | Pro, 30 days | ₹199 |
   | `pro_pass` | Pro till 31 May 2027 | ₹1,199 |
   | `pro_pass_next` | Pro till 31 May 2028 | ₹1,999 |
   | `parent_month` | Parent add-on, 30 days | ₹49 |
   | `parent_pass` | Parent add-on till 31 May 2027 | ₹299 |
   | `parent_pass_next` | Parent add-on till 31 May 2028 | ₹499 |
   Google keeps a service fee on Play sales (15% for most small developers). Using the same prices as the website is
   simplest and honest; raising the Play prices is allowed if you prefer.
6. **Let the server check Play purchases:** Play Console → Users and permissions → invite the Firebase service account's
   email (the `client_email` in `FIREBASE_SERVICE_ACCOUNT_JSON`) with "View financial data" and "Manage orders". (Or
   create a separate one and set `PLAY_SERVICE_ACCOUNT_JSON`.)
7. **Refunds reach the app:** Play Console → Monetize → Monetization setup → Real-time developer notifications → a
   Google Cloud Pub/Sub topic with a **push** subscription to
   `https://jeeforge.netlify.app/v1/play/rtdn?token=<your PLAY_RTDN_TOKEN>`; tick voided-purchase notifications.
8. **Test on your phone** with the test APK (and later the internal-testing build):
   - sign in (email, and Google after step 4);
   - airplane mode → practice, notes and syllabus still work;
   - buy with a Play licence-tester account (Play Console → Settings → License testing): the plan unlocks;
   - turn on the daily reminder for a time 2 minutes away;
   - add the home-screen widget; long-press the app icon for the shortcuts; press Back on every screen.
9. **Sign and upload** the AAB **8.1.0 (versionCode 7)**: `android/release/JEEForge-8.1.0-unsigned.aab`, sign with your upload key
   (`jarsigner -keystore android/signing/upload-keystore.jks -signedjar JEEForge-8.1.0.aab android/release/JEEForge-8.1.0-unsigned.aab upload`),
   upload to Internal testing.
   - Test accounts for every plan: `node backend/scripts/make-test-accounts.js <your email>` (after step 3); add the same
     emails as Play licence testers.
   - Admin dashboard: `node backend/scripts/set-admin.js <your email>`, then open `https://jeeforge.netlify.app/admin.html`.
   - Before launch week: **Firebase Blaze** plan and a **paid Groq** tier (`audit/load_test.md`).
10. **Closed test:** Google Play requires new personal developer accounts to run a closed test with at least 12 testers
    for 14 days in a row before production. **For Gita Jayanti (20 Dec) it must start by about 30 Nov / 1 Dec**; every
    day later moves launch towards Datta Jayanti (23 Dec) or beyond. Start it with this 8.1.0 build; fixes can follow
    in the same track.
11. **Store listing updates:** Data safety (add: purchase history through Google Play; app activity for reminders on the
    device), content rating questionnaire, target audience 13+ (students), privacy policy line about Google Play Billing.
12. **Production release** after the closed test.

## 3. Left — engineering (me), by priority
| When | Item | Why |
|---|---|---|
| Before launch | Teacher spot-check of the 680 new conceptual questions (`audit/new_questions_v81.md`) | AI-drafted and self-checked; a subject teacher should look before launch |
| Before launch | Fix whatever your phone test (step 8) finds | I cannot run Android here (no emulator), so the app has been compiled and contract-tested, not used on a phone |
| Before launch | Crash reports for the app (Firebase Crashlytics) | Today a crash on a student's phone is invisible to us |
| Before launch | "Update the app" prompt (Play in-app updates) | Needed when a web update needs newer Android code |
| Before launch | Marketing pack (deferred task 3): store text with "no books in the bag", feature graphic, Instagram series | When you start marketing |
| After launch | Native screens in Kotlin/Compose, step by step (bottom bar, Home, Today's 10, practice, Mistake Book, Profile) | Agreed: after 8.1 ships |
| After launch | More questions for thin topics (< 20 own questions) | `audit/syllabus_coverage.md` lists them |
| After launch | Weekly XP leagues (server leaderboard) | Daily return habit; the main growth lever of the top study apps |
| After launch | Hindi | Large share of JEE/NEET aspirants study in Hindi |
| After launch | PYQs as text from the official papers (no images) | Faster, searchable, works offline, copyright-safe (several sessions) |
| After launch | Play subscriptions (auto-renew monthly) | Only if one-time monthly passes convert badly |

## 4. What makes JEEForge a market leader (my view) and where each stands
1. **Works offline and opens instantly** — free study is inside the app. ✅ v8.0
2. **Fair price, no feature maze** — Free / Plus / Pro, one exam pass, parent add-on. ✅ v7.9
3. **A reason to come back daily** — Today's 10, streak with freeze, reminder, widget. ✅ v7.8–v8.0 · Leagues ⏳
4. **Feels like a phone app** — native sign-in, Play payments, Back button, shortcuts, share sheet, widget. ✅ v8.0
5. **Ratings** — Play rating card only at happy moments (5-day streak + today's 10 done). ✅ v8.0
6. **Trust** — our own solutions, no copied coaching text, no invented claims. ✅ ongoing
7. **Reach** — Hindi ⏳, faster text PYQs ⏳.
