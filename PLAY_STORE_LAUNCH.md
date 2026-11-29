> **v8.0 (25 Nov 2026): the app is now a native Android app with Google Play Billing, not a Trusted Web Activity.**
> Steps below about the address bar, the TWA and "no prices in the app" are out of date. Current steps: `ROADMAP.md` §2.

> **v7.7 update (2026-11-25):** the app now opens `jeeforge.netlify.app` (not `vjeeforge`), and it is version 7.7.0 (code 3).
> New icon and feature graphic are in `store-listing/play/`. Plans are bought on the website; the app unlocks them by
> itself, with no price or payment link inside the app. Free study works offline. Details: `HANDOFF_v7.7.md`.
> Where this guide says `vjeeforge.netlify.app`, use the address you finally pick (see HANDOFF_v7.7 §3).

# JEEForge — Google Play launch kit

The Android app is a **Trusted Web Activity (TWA)**: a small native shell (`com.jeeforge.app`) that opens your website full-screen, with no browser bar. Google officially supports this approach. When you update `index.html` on Netlify, the app updates instantly, with no new Play release needed.

## What's in this folder

| Path | What |
|---|---|
| `android/release/JEEForge-6.0.0-play.aab` | **Upload this to Play Console** (signed, targetSdk 36, minSdk 24) |
| `android/release/JEEForge-6.0.0-test.apk` | Install on your own phone to test before uploading |
| `android/signing/upload-keystore.jks` + `keystore.properties` | Your **upload key** and its password. **Back these up now** (password manager plus an offline copy). Never commit them to git or share them. |
| `android/project/` | Android source. Rebuild with `./gradlew bundleRelease` (needs the Android SDK). Bump `versionCode` in `app/build.gradle` and `twa-manifest.json` each release. |
| `.well-known/assetlinks.json` | Proves you own the site, which removes the browser URL bar inside the app |
| `manifest.json`, `sw.js`, `icons/`, `offline.html` | PWA files (the live site currently has **no** manifest; it returns 404) |
| `privacy.html`, `terms.html`, `delete-account.html` | Required public URLs for the Play listing |
| `netlify.toml` | Auth proxy for Google login inside the app, plus security headers |
| `store-listing/play/` | Icon 512×512, feature graphic 1024×500, 6 phone screenshots 1080×1920 |

## Step 1: Fill the placeholders (10 min)

In `privacy.html`, `terms.html` and `delete-account.html`, replace:
- ✅ Filled (v7.7): support jeeforge.support@gmail.com · grievance officer Vaghela Het Kamleshkumar · Anand, Gujarat · 25 Nov 2026. Was:
- `SUPPORT_EMAIL`: a public support address (not your personal Gmail if you can avoid it)
- `EFFECTIVE_DATE`: launch date
- `GRIEVANCE_OFFICER_NAME`: your name (India's IT Rules require a grievance contact)
- `JURISDICTION_CITY`: your city

## Step 2: Deploy the website (Netlify)

Upload the **whole `JEEForge_v6` folder except `backend/`, `android/`, `tools/` and `store-listing/`** to your Netlify site `vjeeforge.netlify.app`. The app is hard-wired to this domain. To use another domain, tell me and I'll rebuild the app.

Then check that each of these opens:
- `https://vjeeforge.netlify.app/manifest.json`
- `https://vjeeforge.netlify.app/.well-known/assetlinks.json` (shows JSON, not a 404)
- `https://vjeeforge.netlify.app/privacy.html`
- `https://vjeeforge.netlify.app/__/auth/handler` (a Firebase page, not a Netlify 404)

Note: Netlify Drop sometimes skips folders starting with a dot. If `.well-known` is missing after upload, deploy with the Netlify CLI or a Git repo instead.

## Step 3: Firebase / Google login inside the app

1. Firebase Console → Authentication → Settings → **Authorized domains** → add `vjeeforge.netlify.app`.
2. Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client "Web client (auto created by Google Service)" → **Authorized redirect URIs** → add `https://vjeeforge.netlify.app/__/auth/handler`.
3. Publish `database.rules.json` (if not already done).

Why: Inside the app, Google login uses a full-page redirect through your own domain. Chrome blocks the old cross-site method.

## Step 4: Test on your phone

1. Install `JEEForge-6.0.0-test.apk` (allow "install unknown apps").
2. Check: no URL bar at the top (if you see one, assetlinks is wrong). Email signup works, Google login works, practice works offline after first load, and Profile → Delete account works.

## Step 5: Play Console

1. **Create the developer account** at play.google.com/console ($25 one-time). It needs ID verification, which takes a few days.
   - **New personal accounts must run a closed test with at least 12 testers for 14 continuous days** before you can publish to production. Start this early. Organization accounts (need a D-U-N-S number) skip this.
2. Create app → name **JEEForge — JEE & NEET Prep** → App → Free.
3. **App signing**: keep "Google-managed key" (the default). Upload the `.aab`.
4. After the first upload: Play Console → Test and release → **App integrity** → App signing → copy the **SHA-256 of the "App signing key certificate"**. Add it as a second fingerprint in `.well-known/assetlinks.json` (keep the existing upload-key one) and redeploy. **Without this, the Play-installed app shows a URL bar.**
5. Fill out **App content**:
   - Privacy policy: `https://vjeeforge.netlify.app/privacy.html`
   - Ads: **No**
   - App access: "All functionality requires sign-in". Provide a test account (create one, e.g. `playreview` with a strong password, and give the username and password).
   - Content rating (IARC): category "Reference, News, or Educational". Answer No to all violence, sex, drugs, gambling and user-interaction questions. Expected rating: Everyone / 3+.
   - Target audience: **13–15, 16–17, 18+**. Do **not** tick under 13, which pulls you into the Families program.
   - Data safety: see the table below.
   - Account deletion URL: `https://vjeeforge.netlify.app/delete-account.html`
   - Government app: No. Financial features: No. Health: No.
6. **Store listing**: use the text below and upload everything in `store-listing/play/`.
7. Release to **Closed testing** first. Then, after 14 days with 12+ testers, apply for Production.

### Data safety form answers

| Question | Answer |
|---|---|
| Collects or shares user data? | **Yes, collects.** Shared with third parties: **No** (Firebase, Groq and Razorpay are service providers, which Play doesn't count as sharing) |
| Encrypted in transit? | Yes |
| Users can request deletion? | Yes |
| Personal info → **Name** | Collected · App functionality, Account management · Required |
| Personal info → **Email address** | Collected · App functionality, Account management · Required |
| Personal info → **User IDs** | Collected · App functionality, Account management · Required |
| Personal info → **Other info** (date of birth) | Collected · App functionality (age check for parental consent, DPDP Act) · Optional (needed only for cloud backup and AI doubts) |
| Personal info → **Email address / Phone number** of a parent | Collected only if the student asks a parent for consent · App functionality · Optional |
| App activity → **App interactions** (practice progress, mock results) | Collected · App functionality (sync across devices) · Optional (minors: only after a parent approves) |
| App info and performance → **Crash logs** | Collected (error message, file, line, app version, browser name; scrubbed of emails/tokens) · Analytics · Optional |
| App activity → Other user-generated content | Declare **only** once you turn on the AI Doubt Solver (questions are sent to the AI provider) · App functionality · Optional |
| Financial info | **Not collected in the Play app** (payments are disabled inside it, see below) |
| Location, contacts, photos, device IDs, ads ID | Not collected |

### Store listing text

**App name (≤30):** `JEEForge — JEE & NEET Prep`

**Short description (≤80):** `JEE & NEET: 14,362 questions incl. 10,039 real PYQs, mock series, progress`

**Full description:**
```
JEEForge helps you prepare for JEE Main, JEE Advanced and NEET with focused daily practice.

Not an official app: JEEForge is independent and not affiliated with the NTA, the IITs, the NMC or any government body. Previous-year questions are from officially published papers (nta.ac.in, jeemain.nta.ac.in, jeeadv.ac.in, neet.nta.nic.in).

PRACTICE THAT ADAPTS
• 4,323 practice questions across Physics, Chemistry, Mathematics and Biology (JEE track 3,330 · NEET track 3,052)
• Real previous-year papers with official answers and AI step-by-step solutions (checked against the official key) (JEE Main 2021–2024: 91 shifts · JEE Advanced / IIT-JEE 2007–2025 · NEET 2020–2025), each tagged with how often its pattern repeats
• Mock test series: full, part and subject tests that never repeat a question inside a series
• Adaptive difficulty that grows with you, from Easy to Extreme
• Speed Blitz, Marathon and chapter-wise practice modes
• Detailed solutions for every question

COMPLETE 2026 SYLLABUS
• Chapter-wise syllabus for JEE Main 2026, JEE Advanced and NEET UG
• Weightage and PYQ trends for every chapter
• Formula notes and chemistry reaction notes

MOCK TESTS & PROGRESS
• NTA-style mock tests with an estimated rank
• Accuracy, XP and weak-chapter tracking
• Mistake book and spaced revision so you never repeat the same error

BUILD A STUDY HABIT
• Daily goals, streaks and XP levels
• A friendly study buddy that keeps you going
• Dark mode and offline practice after first load

Your progress stays on your device, and your account is protected with secure Firebase sign-in. Delete your account any time from Profile.

JEEForge is an independent study app and is not affiliated with NTA, IIT or any government body.
```
**Category:** Education · **Tags:** Exam prep, Education · **Contact email:** your support email

## ⚠️ Decisions you need to make

1. **Payments inside the Play app.** Google Play policy requires Google Play Billing for digital subscriptions bought inside the app. Razorpay checkout inside the app can get it rejected. So **in the Play app, all upgrade and payment screens are hidden** (`JF_IS_PLAY_BUILD`). Users who already paid on the website keep their plan. Options later:
   - (a) Add Google Play Billing through the Digital Goods API (TWA supports it, but it needs backend work).
   - (b) Enroll in Play's **User Choice Billing** for India, which lets you offer Razorpay alongside Play Billing. Google still takes a reduced fee.
   - (c) Keep the app free and sell only on the web. Note that you must **not** tell users inside the app to "go buy on the website" (anti-steering rule).
2. **AI Doubt Solver** shows "Under Development" in the app. I removed AI claims from the store text and meta tags. **The web paid plans (Pro/Max) still advertise "AI Doubt Solver (unlimited)" and "1-on-1 AI tutor", which don't exist yet.** Fix this before taking money, or you will face refund and consumer-complaint risk.
3. **Users under 18.** India's DPDP Act requires verifiable parental consent to process data of anyone under 18, and many JEE/NEET students are 16–17. The privacy policy asks for guardian consent, but get proper legal advice before scaling.
4. **Package name `com.jeeforge.app` is permanent** once uploaded. To change it, tell me before the first upload.
5. **Question content.** Make sure you have the rights to all questions (PYQs from NTA are generally fine; content copied from coaching books is not). Copyright complaints are a common reason Play removes education apps.

## Releasing updates
- **Website changes** (questions, UI, fixes): just redeploy Netlify. Bump `CACHE` in `sw.js` so phones fetch the new version.
- **App shell changes** (icon, name, colors): increase `versionCode` and `versionName` in `android/project/app/build.gradle`, run `./gradlew bundleRelease`, and upload the new `.aab`.


## v7.6 release (2026-11-22) — what changed for the Play build

**Store mode (HANDOFF §6, owner decision "safest path").** The Play app opens `/?src=twa`; the app then hides every price,
buy / upgrade / trial / "ask a parent to pay" button, the pricing window and Razorpay. Locked features say only
"🔒 Included in Pro" (or Basic / Max). Plans bought on the website unlock in the app automatically (same account).
Profile has one neutral row: "🌐 JEEForge website — about us, FAQ, contact" (no prices or plans). The website keeps selling.
Tested by `tools/e2e_store.js` (both builds). The flag now lives in sessionStorage, so using the app no longer hides prices on the website.
Because nothing is sold in the app, the student-details form (gender, category, parent mobile, PIN) is never shown in the Play build.

**Build the 7.6.0 AAB (you, on your computer — I never touch the keystore):**
1. `android/project/app/build.gradle` and `twa-manifest.json` are already at versionCode **2**, versionName **7.6.0**, targetSdk **36**.
2. Deploy the website first (see SECURITY_AND_DEPLOY.md → v7.6 deploy). The app shows whatever the site serves.
3. `cd android/project && ./gradlew bundleRelease` (your `android/signing/keystore.properties` must exist), or `bubblewrap build`.
   Output: `app/build/outputs/bundle/release/app-release.aab`. Upload that. The files in `android/release/` are the old 6.0.0 builds — do not upload them.
4. **assetlinks.json:** Play Console → Test and release → App integrity → App signing → copy the **App signing key** SHA-256 and add it
   to `sha256_cert_fingerprints` in `.well-known/assetlinks.json` (keep the upload-key line that is already there). Redeploy the site.
   Check `https://vjeeforge.netlify.app/.well-known/assetlinks.json`, then open the app: no URL bar = correct.
5. Internal testing track first → pre-launch report must be clean → test on real phones (Android 8, 10, 13, 15 at least) → closed testing → production.
6. **Before release:** re-read Google Play's Payments policy and "Understanding Google Play's Payments policy" (rules change). If you later
   enroll in User Choice Billing (India), Razorpay can come back inside the app next to Play Billing — that needs Play Billing Library work and
   backend checks of Play purchase tokens (phase 2).
7. Store listing: the counts above are the real v7.5.2/7.6 numbers. "Estimated rank" is a Pro feature; keep it out of the short description.
