# JEEForge — HANDOFF v7.8 (simpler start + kinder free limit)
Date: 2026-11-25. Builds on `HANDOFF_v7.7.md` (rules §0 of `HANDOFF_v7.6.md` still apply). Branch: `v7.7-play-app`.
Does `IMPROVEMENTS.md` Top 5 items **1** and **2** only.

## 1. Simpler start (IMPROVEMENTS #1)
- **Sign-in screen.** One big "Continue with Google" button at the top. The same button signs in or makes the free
  account (no Sign In / Sign Up choice first). Email and username sign-in sit behind "Use email or username instead".
  Inside the Android app it still uses this site's `/__/auth` handler (v7.7 fix).
  - Not built: Google's separate "One Tap" pop-up (the Google Identity Services prompt). It needs Google's script, a CSP
    change and an OAuth client setting; ask if you want it.
- **Onboarding is 2 steps:** exam, then class. The name comes from the sign-in. The old steps for name, weak chapters,
  school/city/coaching, study hours, target and "how did you hear" are gone. The 7-second "Setting up your course"
  screen is gone too; the question bank loads in the background.
- **One welcome screen:** "Welcome, <first name>! Your <exam> practice is ready" with one main button,
  **"Start your first 10 questions"** (opens today's 10), and "Look around first".
- **Home has one main action:** a "Today's 10" card at the very top (0/10 → "Continue" → "Done ✓, 7 of 10 right, tap to
  practise more"). The old "Start Practice Session" button left Home (adaptive practice is the first tile in Practice).
- **Date of birth only when needed.** No more pop-up after every sign-in. It is asked:
  - for an AI doubt (unchanged: the server answers 451, the app shows the date-of-birth sheet);
  - before a first payment, if it is still missing (then the student-details form as before; "Later" still continues);
  - from Profile → "Cloud backup" → "Turn on".

  Until it is given, cloud backup stays off (the DPDP rule is unchanged), and Profile says so. Under 18, the parent
  approval sheet opens right after the date of birth (not during a payment, which does not need it), and no longer at
  every sign-in; Profile shows "Ask a parent" until it is approved.
- **Student details only before a purchase.** The Home "Complete your student details" reminder is removed. Details are
  still asked before the first purchase and can be filled any time in Profile → Parent corner (website).
- **Tour moved to Profile.** It no longer opens by itself, and the button left the Practice tab. Profile → Settings →
  "What can JEEForge do? Take the 30-second tour".
- **Profile → "Edit name, class & target"** opens an optional sheet: name, class, target rank/score, daily study hours,
  how you heard about us. Exam change stays in Settings (exam lock rules unchanged).

## 2. Kinder free limit (IMPROVEMENTS #2)
When the free limit is reached (30 questions a day, or the PYQ limit), the wall now says "Today's free questions are
done. New ones unlock at midnight. Until then:" and offers:
1. **"Review today's mistakes (N)"**: a short set of the questions answered wrong today. The server counts a question
   once a day, so these use no new questions. The set ends with a "Review done" summary.
2. **"Read notes: <chapter>"**: opens Notes at the chapter missed most today. Concept notes (key ideas + traps) are a Pro
   feature, so for free users this points at the free formula notes (Physics on Free; all subjects from Basic). If that
   chapter is not open on the plan, it says "Read chapter notes" and opens the Notes tab.
3. "Done for today".
- No mistakes today → "No mistakes today. Well done! 🎉" and the notes option.
- Website only: one small "Need more questions a day? See plans" link at the bottom. The old hard-coded "from ₹149/mo"
  is gone. Play app: no link, no price (store mode).

## 3. Files
- New: `jf-start.js` (welcome start, Today's 10 card, Profile setup sheet + cloud-backup row, limit wall, review set).
  Added to `index.html`, the `tools/build_site.js` allowlist and the `tools/split.py` precache. Public file, not gated.
- Changed: `index.html` (sign-in card, Home, Profile), `app.js` (onboarding, date-of-birth timing, payment asks the date
  of birth if missing, limit checks let today's review through), `jf-ui.js` (no auto tour), `jf-exam.js` (set-up screen
  removed), `styles.css`.
- Android: version 7.8.0, versionCode 4 (`app/build.gradle`, `twa-manifest.json`). No other Android change.

## 4. Tests
- New `tools/e2e_start.js` (50 checks): sign-in screen, 2-step onboarding, welcome → today's 10, no date-of-birth pop-up
  or tour, Home card, Profile tour / setup / cloud backup, date of birth before payment, limit wall (review, notes,
  PYQ wording, normal practice still stops), Play app has nothing about buying. Added to `run_all_tests.sh`.
- Updated: every sign-up test opens "Use email or username instead" first; `e2e_full_test.js` now checks that the
  date-of-birth sheet does **not** open by itself (and no longer needs the old `/home/user/JEEForge_v6` path);
  `e2e_xss.js` covers the welcome screen and the Profile setup sheet.
- `bash tools/run_all_tests.sh`: **ALL TESTS PASSED**, 17 groups (backend 64, DB rules 12).
- Note for this cloud sandbox: firebase-tools 15 sends emulator calls through `HTTPS_PROXY` and ignores `NO_PROXY`, so
  the DB-rules group fails here with "refusing t…". With firebase-tools 13.35.1 first on `PATH` it passes. On your PC
  any version works.

## 5. Owner to-do
1. **Deploy to see it in the app.** The app opens `jeeforge.netlify.app`, which Netlify builds from `main`. `main` is
   still v7.6 (v7.7 and v7.8 are only on this branch). Merge `v7.7-play-app` into `main` (or turn on Netlify branch
   deploys) and the new screens appear in the app without a new install.
2. **Test APK:** `JEEForge-7.8.0-TEST.apk` is debug-signed with a new debug key. Uninstall the 7.7.0 test app first
   (Android refuses an update signed with a different key). Like before, it shows a browser bar, because
   `assetlinks.json` lists only the upload key.
3. Play release: build and sign the AAB with your keystore as before (`./gradlew bundleRelease`), versionCode 4.

## 6. Next (from IMPROVEMENTS.md, not done here)
Items 3–5 of the Top 5: simpler plans (owner decides prices), daily notifications (FCM), PYQs as text from official PDFs.
