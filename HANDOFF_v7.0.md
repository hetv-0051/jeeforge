# JEEForge — HANDOFF v7.5, base v7.0 (tracks + mock series + PYQ engine + first real paper)
Date: 2026-11-21. Paste this file into the next chat and upload `JEEForge_v7.0.zip`.

## 0. Rules (never break)
- **Firebase:** project jeeforge-v-8bf02 (Singapore DB). The live site is vjeeforge.netlify.app.
- **Signing:** never touch android/signing.
- **Claims:** no invented prices or claims. Never inflate counts.
- **Trust:** never trust the client for plan, price or quota.
- **Replies:** caveman mode, with a token counter line at the end.
- **Copyright:** use only the question text and the official or verified answer. Write our own solutions. Never copy coaching solution text.
- **GUJCET:** skipped.

## 1. Base-version warning
- v7.0 was built on the **v6.8 zip**, because that is what was uploaded. The v6.9.1 `/admin/` app is NOT inside it.
- To merge, copy the files listed in `PATCH_FILES_v7.0.txt` over the v6.9.1 folder.
- If v6.9.1 also edited `app.js`, `index.html` or `sw.js`, merge those by hand. For `sw.js`, re-run `python3 tools/split.py --sw-only`.

## 2. Done in v7.0 (details in PHASE11_NOTES.md)
- **Tracks:**
  - JEE (Main + Adv) and NEET UG are separate.
  - Physics and Chemistry are shared in `questions.js`. Maths is in `questions-jee.js`, Biology in `questions-neet.js`.
  - The track card on Home switches tracks live.
- **Question types:** mcq, multi (JEE Adv partial marking), num (exact or range), match (List-I/II table), ar. Text is KaTeX, figures are webp.
- **Mock series:** three tabs in the Mock sheet (JEE Main · JEE Advanced · NEET UG), each with its own series. Setup loading screen before "Your plan is ready" (v7.0.1).
  - 8 JEE series and 7 NEET series, plus Previous Year Papers.
  - Seeded, repeat-free tests. Test counts are real.
  - Instructions screen, resume draft, review screen, AIR only on full tests.
- **PYQ engine:**
  - Papers are in `data/pyq/index.json` and `data/pyq/<EXAM>/*.json`, lazy-loaded.
  - Practise in paper order, or take the full paper as a test with the original marking.
- **First paper: JEE Advanced 2024 Paper 1.**
  - 51 questions; answers match the key 51/51; own solutions; 13 figures.
  - Source files: `tools/pyq/adv2024p1_{m,p,c}.py`. Builder: `tools/pyq/make_paper.py`.
- **Honest counts:**
  - Meta tags, manifest, store text and onboarding now say 4,323 questions (JEE 3,330 · NEET 3,052) + 51 verified PYQs.
  - The 450 old "year-tagged" bank questions are no longer called PYQs.
- **Tests:** backend 44/44; `tools/e2e_v7_exam.js` passes.

## 3. Still pending (user side)
1. **Firebase rules:** publish `database.rules.json` in the console.
2. **Netlify:** deploy and test, including `/data/pyq/...` loading.
3. **Backend:** not deployed. The URL placeholder still needs replacing (LAUNCH_CHECKLIST.md).
4. **Review:** check the JEE Adv 2024 P1 solutions in the app. Use the "Report an error" link, or tell me the question number.

## 4. Next tasks (in order)
1. **JEE Advanced 2024 Paper 2:**
   - Official paper: `https://jeeadv.ac.in/past_qps/2024_2_English.pdf`.
   - Key: Drive `KEY_FIITJEE_JEEAdv_2024_2.pdf` (id `1re_wHZ60wfdkcpDvbfGCGKp53p2jmJNG`).
   - Read the key with `read_file_content`. The result is saved to disk; grep the `Ans.` lines.
   - Check the paper's own section layout, because P2 can differ from P1. Add a layout next to `ADV24`.
2. **JEE Adv 2025 P1/P2, then 2023 back to 2007.** Keys for 2007, 2009, 2010, 2011 and 2012 P2 are missing: solve them ourselves and have the user review.
3. **JEE Main 2025 → 2019.** These are FIITJEE PDFs in Drive `Mains/question papers`.
   - Layout: 20 MCQ + 5 numerical per subject (2025). Older years have 10 numerical, attempt any 5: add an "attempt any N" rule to the section.
   - IDs: `2e8 + year·1e4 + shiftCode·100 + n`.
4. **NEET 2025 → 2020.**
   - Within a year all booklet codes have the same questions, so keep one canonical code.
   - Layout: 45 per subject; 2021–2024 had Section B (attempt 10 of 15).
   - IDs: `1e8 + year·1e4 + n` (n up to 200).
5. **Chapter PYQ heatmap and year badges in chapter practice.** The PYQ data already carries `ch` and `pyq.year`.
6. **Native numerical and multi-correct questions in the bank.** Then the JEE Advanced-style mock can add a multi section.

## 5. Tricks
- **Page images:** `pdftoppm -r 90 -gray` with two pages side by side for reading. Use 150 dpi for crops.
- **Figures:** embedded raster figures come out with `pdfimages -png -p`; composite the smask onto white. Vector figures (chemistry structures) must be cropped from the 150 dpi page render.
- **FIITJEE key text:** it has column jumble. Map each `Ans.` line to its question by reading the nearby `Q.n` markers.
- **Drive download:** `download_file_content` returns base64 into the context. Avoid it for big PDFs; use `read_file_content` (saved to disk) or the official URLs.

## v7.1 status (latest)
- Practice hub, daily practice, topic and sectional tests, most-asked badges, pricing window and flip flashcards are done.
- PYQs: 236 verified across 6 JEE Advanced papers; 64 more are held back until their answers are checked.
- Pricing: Monthly, Yearly and Exam pass only. Quarterly and half-yearly were removed (v7.2).
- v7.2: landing showcase, feature tour and upgrade hero, all with real numbers.
- **Next:**
  1. Fix the 2022 layout and the 2021 key parse.
  2. Manually check the 64 held-back questions.
  3. JEE Main and NEET: the user must make those Drive PDFs downloadable (a public folder link, or upload).
  4. Write solutions for the image PYQs in batches.

## v7.3 status (latest)
- **PYQs:** 9,147 verified, in 101 papers (92 can run as full tests). They appear in practice, daily sets and topic tests too. The app now has 13,470 questions in total.
- **Fast import method:**
  - FIITJEE public PDFs: `http://cms.fiitjee.com/Resources/DownloadCentre/Document_Pdf_<N>.pdf` (scan 1–900 with `tools/pyq` notes).
  - Drive PDFs: `download_file_content` saves the binary to disk (no context cost). Listing Drive costs about 1.3k tokens per 5 files.
- **Next imports:**
  - JEE Main 2019, 2020 and 2025 (Drive).
  - JEE Advanced 2016–2022: FIITJEE public docs 235/236, 277/278, 319/320, 341/342, 388/389, 426/427 and 459/460 contain "Q.n … Ans." per question; crop the official papers or those booklets.
  - NEET 2020–2021 (Drive; 2020 Aakash is two-column).
- **Then:** own solutions for PYQs in batches, and manual checks of the held-back questions.

## v7.4 status (latest)
- **PYQs:** 10,039 verified.
  - JEE Main 2021–24: 8,078.
  - JEE Advanced / IIT-JEE 2007–2025: 808.
  - NEET 2020–2025: 1,153.
- **Pattern tags:** repeated-pattern tags with years, and a "Similar PYQs" list on each question.
- **Exams:** three sections (Main / Advanced / NEET), each with its own PYQ-source choices.
- **Rebuild order after adding papers:**
  1. `make_paper.py`
  2. `build_img_papers.py`, then restore the Main and NEET entries in the index.
  3. `build_main_papers.py` (`--force` re-renders images).
  4. `build_neet_papers.py`
  5. `build_advold_papers.py`
  6. `trim_top.py` on any new image folder (only once per fresh image).
  7. `pyq_similarity.py`
  8. `build_practice.py`
  9. `tools/split.py --sw-only`
- **Still missing:**
  - JEE Adv 2008, 2014, 2015, 2017 P1, 2018, 2019 P1 and 2022. Their FIITJEE booklets print answers in other layouts, and 2009–2011 isn't available at all.
  - NEET before 2020: not in Drive.
  - JEE Main 2019, 2020 and 2025: in Drive.

## v7.5 status (latest) — see PHASE11_NOTES v7.5
- Plan gating is fixed. JEE Advanced / cross-exam PYQs and the rank estimate need Pro. There are now PYQ Mix mock series, a realistic card flip and a 7-second setup.
- **Google sign-in fix (owner, Google Cloud console):** open project jeeforge-v-8bf02, then APIs & Services → Credentials → OAuth 2.0 Client "Web client (auto created by Google Service)".
  1. Authorized JavaScript origins: add `https://vjeeforge.netlify.app`.
  2. Authorized redirect URIs: add `https://vjeeforge.netlify.app/__/auth/handler`. Keep the `firebaseapp.com` one.
  3. Firebase console → Authentication → Settings → Authorized domains: add `vjeeforge.netlify.app`.
  4. Wait about 5 minutes, then try again in a private window.

## v7.5.1 status (latest) — investor-demo build
- **Rank estimate is Pro-only everywhere:** Progress tab, mock result, the share card (free users see score % only), and the hub tile text no longer mentions it.
- **Plans window:** a "Coming soon: JEE Main + Advanced plan" card for JEE students (no price; Pro already covers Advanced until then).
- **Honest counts fixed:**
  - The tour said "10,039 from JEE Advanced"; it now splits by exam: Main 8,078 · Adv 808 (11 years, 2007–2025) · NEET 1,153.
  - Meta/twitter text says 14,362. Numbers are formatted with commas.
  - PYQ years are sorted, and the JEE Advanced card shows 🔒 Pro when locked.
- **Checks run:**
  - backend 45/45; `tools/e2e_v7_exam.js` passes.
  - A full sweep of every tab and feature for JEE Main free/pro, JEE Adv pro and NEET free/pro found 0 page errors.
  - 10,039 PYQs, 116 papers, 10,065 image refs: 0 missing images, 0 duplicate ids, 0 bad answers.
- appVersion 7.5.1; sw.js regenerated.

## v7.5.2 — exam locked to sign-up choice
- **Removed the one-tap switcher.** The JEE Main / Advanced / NEET switcher is gone from the Home card and the Practice hub. Both now show a fixed "🔒 Your exam" pill.
- **Access per exam:**
  - JEE Main: Main questions only. Advanced PYQs need Pro and an opt-in.
  - JEE Advanced: Main + Advanced.
  - NEET: NEET only. JEE Physics/Chemistry PYQs need Pro.
- **One correction allowed:** a student can fix a wrong sign-up pick once (Profile → exam, with a confirm dialog). After that, the exam is fixed. Accounts made before this version are locked to their current exam, with one change left.
- **Count fix:** the Start button counts only the student's own exam (JEE Main free: 11,139).
- **Limit:** the lock lives in the student's synced profile, not on a server. True server enforcement needs the backend deployed.
