# v7.0 — Exam tracks, question types, mock test series, real PYQ papers

## What changed

### Two tracks, shared Physics + Chemistry
- The question bank is split into 3 files (`tools/bank_split.js` makes them):

  | File | Contents | Questions |
  |---|---|---|
  | `questions.js` | Physics and Chemistry (shared) | 2,059 |
  | `questions-jee.js` | Mathematics | 1,271 |
  | `questions-neet.js` | Biology | 993 |

- A JEE student downloads 3,330 questions and never gets Biology. A NEET student gets 3,052 questions and never gets Maths. Before this, everyone downloaded all 4,323.
- A small inline loader in `index.html` picks the track file from the saved profile.
- Switching track (Home card, or the button in the Mock sheet) loads the other file on the spot. No reload is needed.
- Bug fixed: Analytics and the study planner checked `profile.exam === 'NEET UG'`, which is never true, so NEET students saw Maths there.

### Question types (`jf-exam.js`)
- `mcq`: single correct. This is the existing type.
- `multi`: one or more options correct. Uses JEE Advanced partial marking (+4 / +3 / +2 / +1 / 0 / −2), checked in tests.
- `num`: numerical answer, either an exact value or a range `{min,max}`.
- `match`: List-I / List-II drawn as a table, answered as a single choice.
- `ar`: assertion–reason. This is the existing type.
- PYQ text uses `$…$` LaTeX, rendered by the self-hosted KaTeX. Text outside the maths is HTML-escaped.
- Figures load lazily from `/data/pyq/fig/*.webp`.
- PYQs are never option-shuffled.

### Mock test series (replaces the old 10 random configs)
- Each test inside a series is fixed and seeded. Tests in the same series never repeat a question.
- The number of tests shown is what the bank can really fill today, capped at 30 per series:

| JEE track | Tests | NEET track | Tests |
|---|---|---|---|
| JEE Main Full (75 Q, 300) | 30 | NEET Full (180 Q, 720) | 8 |
| Part — Class 11 | 15 | Part — Class 11 (90 Q) | 11 |
| Part — Class 12 | 10 | Part — Class 12 | 6 |
| Physics / Chemistry / Maths subject | 30 / 30 / 30 | Physics / Chemistry / Biology subject | 24 / 20 / 8 |
| JEE Advanced-style (SCQ + numerical) | 12 | Speed drills | 30 |
| Speed drills | 30 | | |
| Previous Year Papers | 1 (JEE Adv 2024 P1) | Previous Year Papers | 0 |

- **Patterns:**
  - JEE Main: per subject, Section A has 20 MCQ and Section B has 5 numerical. All are compulsory, marked +4/−1, 3 h.
  - NEET: Physics 45, Chemistry 45, Botany 45, Zoology 45. All marked +4/−1, 180 min.
  - Botany and Zoology are split by chapter name (`JF_BOTANY` regex).
- **Section B numericals:** the bank has no native numericals. Single-correct questions whose four options are all plain numbers with the same unit are asked as "type the value" (`jfNumericForm`).
  - Tolerance is exact for integers and ±1% for decimals.
  - The bank has 839 of these for JEE (Physics 384, Chemistry 180, Maths 275).
- **Before the test:** an instructions screen shows the section table, the marking scheme and the rules.
- **During the test:**
  - The draft is saved automatically. "Continue unfinished test" restores the answers and the time left.
  - Submit is always visible.
- **Result screen:**
  - Shows score, partial count, a subject table and a section table.
  - AIR is estimated only for full JEE Main and full NEET tests; the old screen showed it for every test. Percentile is clamped to 0–99.99.
  - "Review every question" lets you filter by all, wrong, skipped or correct, with solutions.
- New synced key: `jf_series_done`, which stores the best score and attempts per test.

### Previous Year Questions (verified only)
- `data/pyq/index.json` lists the papers. Each paper is in `data/pyq/<EXAM>/<file>.json`, loaded only when it is opened.
- The service worker serves papers stale-while-revalidate. `index.json` is network-first.
- **Pilot: JEE Advanced 2024 Paper 1, all 51 questions:**
  - 12 single correct, 9 multi-correct, 18 integer and 12 matching.
  - Maximum marks are 180, the same as the official paper.
  - Question text was transcribed from the official paper (jeeadv.ac.in archive). The 13 figures were cropped from it.
  - The answers were checked against the published key: 51/51 match, and each question was also solved independently.
  - All 51 solutions were written by JEEForge. No coaching solution text was used.
- PYQ screen: track → exam → paper → **Practise** (in paper order, subject filter) or **Full test** (original sections and marking).
- **Honesty fix:**
  - The old PYQ mode called 450 bank questions "real exam questions" because their `src` line named an exam and year.
  - Those were never checked against an official paper. They now appear separately as "older bank questions tagged …; source tag not yet checked".
  - Only papers in `data/pyq` count as PYQs.
- IDs are `exam×1e8 + year×1e4 + paper×100 + n` (NEET 1, JEE Main 2, JEE Adv 3). For example, JEE Adv 2024 P1 uses 320240101–320240151.

### Counts in the app are now real
- Onboarding used to say "3300+ JEE Main, JEE Advanced & NEET questions". It also listed "XP system" (removed in v6.7) and "every chapter" claims.
- It now shows the exact count for the student's own track and only lists features that exist.
- Home track card: exact count per subject. The PYQ button shows the verified count.
- Meta tags, `manifest.json` and `PLAY_STORE_LAUNCH.md` now say: 4,323 questions (JEE 3,330 · NEET 3,052) + 51 verified PYQs.

## Files
- **New:**
  - `jf-exam.js`
  - `questions-jee.js`, `questions-neet.js`
  - `data/pyq/**`
  - `tools/bank_split.js`, `tools/pyq/*.py` (paper sources + builder)
  - `tools/e2e_v7_exam.js`
- **Changed:**
  - `app.js`: old mock and PYQ code removed; practice handles the new types; NEET bug fix; honest onboarding.
  - `index.html`: loader, track card, mock card text, meta.
  - `styles.css`: `.jfx-*` styles.
  - `questions.js`: now Physics and Chemistry only.
  - `sw.js` and `tools/sw.template.js`, `tools/split.py`.
  - `manifest.json`, `PLAY_STORE_LAUNCH.md`, `tools/e2e_full_test.js`.

## Test
- `cd backend && npm test`: 44/44.
- `NODE_PATH=$(npm root -g) node tools/e2e_v7_exam.js`:
  - track banks, series counts, a 75-question JEE Main test and a 180-question NEET test;
  - scores are checked by hand (39/300);
  - track switch; no page errors.
- Full-paper run (JEE Adv 2024 P1): mixed answers scored 15/180, the same as the hand calculation (+3 −1 +2 partial +4 +3 +4).

## Adding the next paper
1. Write `tools/pyq/<paper>_<subject>.py` like `adv2024p1_m.py`. Use `add(n=…, s=…, ch=…, type=…, q=r"…", o=[…], a=…, sol=r"…", con=r"…")`.
2. Add the paper to `PAPERS` in `tools/pyq/make_paper.py`. JEE Main and NEET need their own section layout, like `ADV24`.
3. Run `python3 tools/pyq/make_paper.py data/pyq`, then `python3 tools/split.py --sw-only`.

## v7.0.1 — Mock series for all three exams + setup loading screen
- **Mock sheet:** it now has three tabs, **JEE Main · JEE Advanced · NEET UG**, available to every student whatever their track.
  - Opening the other track's tab loads that track's bank file first, with a spinner.
  - The default tab is the student's own exam.
- **JEE Advanced:** now has its own full set of series, like the other two exams. Each test has Single correct (+3/−1) and Numerical (+4/0) sections, built from hard and extreme questions.

  | Series | Tests |
  |---|---|
  | Full Tests (42 Q, 144 marks, 3 h) | 12 |
  | Part Tests — Class 11 | 7 |
  | Part Tests — Class 12 | 3 |
  | Physics (14 Q, 1 h) | 20 |
  | Chemistry | 12 |
  | Maths | 13 |
  | Previous Year Papers | 1 |

  The bank has only a limited number of hard and extreme questions, so these counts are lower than JEE Main's.
- **Totals today:** JEE Main has 7 series and 175 tests. JEE Advanced has 6 series, 67 tests and 1 real paper. NEET UG has 7 series and 107 tests.
  - Each exam tab shows a "Previous Year Papers" row; it says "being added" until a paper passes its key check.
- **Setup loading screen:** after the last onboarding step, "Setting up your plan…" appears before "Your plan is ready".
  - It has four lines. Each line ticks when its real work is done: load the track's bank (shows the count), build the mock series (series and test count), check previous-year papers, prepare the study plan.
  - Each line shows for at least 0.55 s, and the whole screen takes about 2.5 s. The spinners stop if the phone has reduced motion turned on.
- **Onboarding exam cards:** they now give the current paper sizes. JEE Main was "90 questions" and is now 75. NEET was "200 questions" and is now 180.

## v7.1 — Practice hub, pricing window, flip flashcards, 185 more PYQs
- **Practice hub** (Practice tab):
  - **Daily Practice:** 10 questions a day. Every student on the same track gets the same set (IST date). A ring shows progress and a streak counts finished days.
  - **Tiles:** Adaptive practice, Topic test, Sectional test, Full mock test, Previous year papers, Most asked topics, Flashcards, Mistake book.
  - Finite sets (daily, topic, PYQ) end with a score summary instead of looping.
- **Topic tests:** pick a subject and chapter, then **Practise** (untimed, with solutions) or **Test** (15 questions, timed, exam marking). Each new attempt gets a new set.
- **Sectional tests:** the per-subject mock series are renamed "Sectional Tests — …".
- **Most asked:** chapters are counted across all verified PYQ papers. A 🔥 "Most asked" badge (top 25% of chapters, at least 3 PYQs) shows on practice and mock questions, and on the Topic picker.
- **Pricing window:**
  - Four plan cards: Free, Basic, Pro (marked "Most popular") and Max.
  - Duration tabs: Monthly, Yearly, Exam pass.
  - Each card shows price, approximate per-month cost, % saved against monthly, cumulative features, and there is a "Compare all features" table.
  - Prices come from `/plans.json` (`node tools/sync_plans.js` copies `backend/plans.config.json`), so the window works before the backend is live. The server still decides every charge.
  - v7.2: quarterly and half-yearly were removed at the user's request. Only Monthly, Yearly and Exam pass exist, and the server refuses any other term (test added, 45/45).
- **Flashcards:**
  - Real 3D flip cards. The front shows a prompt (the formula's name, or "v = ?"); the back shows the formula.
  - Tap or Space flips the card. Swipe right = got it; swipe left = again.
  - Each subject has its own colour; reduced motion is respected.
- **PYQs:** 236 verified questions (was 51). See the table below.
  - Question images are cropped from the official papers. Answers printed in a paper are masked out of its images, and "MARKS TO ALL" questions are marked as bonus.
  - Chapters are auto-tagged by keywords. Image questions show "Official answer: X" for now; step-by-step solutions come in batches.

| Paper | Questions | Answers from | Full test |
|---|---|---|---|
| JEE Adv 2025 P1 | 48 | official key printed in the paper | ✓ |
| JEE Adv 2025 P2 | 48 (1 bonus) | official key printed in the paper | ✓ |
| JEE Adv 2024 P1 | 51 | published key + solved (own solutions) | ✓ |
| JEE Adv 2024 P2 | 28 (+23 held) | published key, two-way cross-check | practice only |
| JEE Adv 2023 P1 | 46 (+5 held) | same | practice only |
| JEE Adv 2023 P2 | 15 (+36 held) | same | practice only |

- **Held back:** 64 questions whose answer could not be cross-checked automatically. They need a manual check.
- **Not done yet:**
  - JEE Adv 2022: the layout parser fails on that paper.
  - JEE Adv 2021: the key format isn't parsed yet.
  - JEE Adv 2019: the papers are scanned (needs OCR).
  - JEE Main and NEET: the papers are only in Drive, and Drive files can't be bulk-downloaded from this session.
- **Tools:** `tools/pyq/crop_paper.py` and `tools/pyq/build_img_papers.py`.

## v7.2 — Why JEEForge (conversion without invented claims)
- **Login screen:** a landing block with live numbers: total questions, real PYQs and year range, and "3 exams, real marking". A "See what's inside" button opens the tour without signing up.
- **Tour:** 5 swipeable slides with simple illustrations: real papers with official answers, mocks that behave like the real exam, every practice mode, mark-loss analysis, and "start free". The last slide offers the 7-day Pro trial (only for logged-in Free users, never in the Play build) or "See plans".
  - It opens automatically once, the first time a student enters the app (`jf_tour_seen`). It can be reopened from the Practice hub and the upgrade window.
- **Upgrade window:** a top section shows what paying unlocks, with real numbers (PYQs, unlimited practice, all mock series, the Max AI-doubt limit from config), "One-time payment · no auto-renewal", and a tour link.
- **Claims:** every number is computed from the data. There are no rank, result or "best app" claims.

## v7.3 — 9,147 verified PYQs, in papers, mocks AND practice
- **Previous-year questions now in the app** (verified, with answers):

  | Exam | Papers | Questions | Full timed tests |
  |---|---|---|---|
  | JEE Main 2021–2024 | 91 shifts | 8,078 | 83 |
  | JEE Advanced 2023–2025 | 6 papers | 295 | 6 |
  | NEET UG 2022–2025 | 4 papers | 774 | 3 |
  | **Total** | **101** | **9,147** | **92** |

- **The whole app now: 13,470 questions** (4,323 practice + 9,147 real PYQs).
- **Sources:**
  - **JEE Main:** FIITJEE "Solutions to JEE(Main)" booklets. 2022 and 2024 come from FIITJEE's public download centre; 2021 and 2023 come from the user's Drive.
  - **NEET:** Aakash Q&A booklets from the user's Drive.
  - **JEE Advanced:** official papers from jeeadv.ac.in. 2025 uses the official key printed in the paper. 2023 and 2024 P2 use FIITJEE published answers, matched question by question; this also fixed an off-by-one in 3 earlier 2023 P1 Chemistry answers.
- **What we take from those booklets:** only the question text (an image cropped from the question number down to just above the answer line) and the printed answer.
  - Solution text is never included. Everything after an answer-key table is skipped, because some booklets repeat the questions inside their solutions.
  - Light-grey watermarks are removed. Disputed answers ("no option matching", "not matching with key", starred) are held back: 29 JEE Main and 6 NEET questions.
- **Practice integration:**
  - **Files:** each track has one compact PYQ file (`data/pyq/practice_JEE.json` 1.8 MB raw, `practice_NEET.json` 0.2 MB), loaded in the background after the bank.
  - **Where they appear:** adaptive practice (capped at about 40% of the pool so the bank is still used), topic practice and topic tests, and 2 questions in every Daily 10.
  - **Plan rules still apply:** JEE Advanced PYQs need Pro (or the trial). NEET students only get NEET PYQs; JEE students get JEE Main, plus JEE Advanced if their plan allows it.
- **Real-exam scoring:**
  - **JEE Main 2021–24:** Section B is "attempt any 5 of 10". Only the first 5 answered count and max marks follow that.
  - **JEE Main 2021:** Section B has no negative marking.
  - **NEET 2022–24:** Section B is "attempt any 10 of 15".
- **Tap to zoom:** tapping any question image opens it full-screen with pinch-zoom.
- **Tools:**
  - `crop_main.py`: JEE Main booklets, with "Ans." and key-table modes and guards against swallowed questions.
  - `crop_neet.py`.
  - `build_main_papers.py`, `build_neet_papers.py`.
  - `trim_top.py`: removes thin slivers left from the previous question.
  - `build_practice.py`.
- **Still not imported:**
  - JEE Main 2019, 2020 and 2025 (in Drive; 2025 files are another coaching format).
  - JEE Advanced 2016–2022 (FIITJEE public booklets exist, plus 2022 official crops).
  - NEET 2020–2021 (in Drive).

## v7.4 — PYQs back to 2007, repeated-pattern tags, three exam sections
- **More previous-year questions:** 10,039 verified PYQs (was 9,147). The app now has 14,362 questions.

  | Exam | Years | Questions | Full timed tests |
  |---|---|---|---|
  | JEE Main | 2021–2024 (91 shifts) | 8,078 | 83 |
  | JEE Advanced / IIT-JEE | 2007, 2012, 2013, 2016, 2017, 2019–2025 | 808 | 6 (2023–25) |
  | NEET UG | 2020–2025 | 1,153 | 5 |

  - **IIT-JEE / JEE Advanced 2007–2021:** from FIITJEE's public solution booklets (question image + printed answer only).
    - Each answer must fit its section's type, or the question is skipped. Old 4×4 matrix-match questions are skipped.
    - Paragraph text is attached to its questions.
    - These papers are practice-only because the marking scheme changes by year.
  - **NEET 2021:** the official NTA booklet (Code M4) with the official NTA final key.
  - **NEET 2020:** Aakash two-column booklet (new `crop_2col.py`, which reads each column separately).
- **"This type of question is asked often" tags:**
  - `tools/pyq/pyq_similarity.py` compares every PYQ's text against all other papers (TF-IDF cosine, same subject, threshold 0.6).
  - 1,819 questions carry `rep = {n, yrs, sim}`.
  - The app shows **🔁 Pattern asked N× · years**. Under the solution it shows "This pattern was asked N×: JEE Main 2021 · NEET 2022 · …", the similar questions, and **Practise these similar PYQs**.
  - 🔥 "Most asked" chapter tags stay as before.
- **Three exam sections:** JEE Main, JEE Advanced and NEET UG are selectable on Home and in the Practice hub. Switching loads the right bank and PYQs and returns to the hub.
- **Which PYQs go into practice:**
  - **JEE Main:** JEE Main PYQs always; "Add JEE Advanced PYQs" is an option (Pro).
  - **JEE Advanced:** JEE Main + JEE Advanced PYQs.
  - **NEET:** NEET PYQs always; "Add JEE Main / Advanced PYQs" is an option, and adds Physics + Chemistry only (`practice_JEE_PC.json`, no Maths).

## v7.5 — Plan gating fixed, PYQ mix mocks, rank estimate = Pro, real card flip, 7-second setup
- **Bug fixed:** when `/plans` couldn't load (backend not deployed), every paid feature counted as unlocked. Now the app uses a bundled copy of the feature table (`JF_FEATURE_FALLBACK`), so free users stay on the free plan.
- **Who gets what:**

  | Student | Free / Basic | Pro and above |
  |---|---|---|
  | JEE Main | JEE Main PYQs and tests only | + JEE Advanced ("JEE Main + Advanced") |
  | JEE Advanced | JEE Main + JEE Advanced bank tests | + JEE Advanced PYQs |
  | NEET | NEET only | + JEE Main/Advanced Physics & Chemistry PYQs |

  - The mock sheet shows only the student's own exam tabs. For JEE Main students on Free or Basic, the JEE Advanced tab shows 🔒 Pro.
  - Each plan card now has a line saying what it means for the student's exam. Prices are unchanged: Pro is the "Main + Advanced" plan.
- **Rank / percentile estimate** after a mock is now **Pro and above** (`percentile_estimate: pro`). Free and Basic users see a locked card instead.
- **PYQ Mix Tests** (new series, real question images):
  - JEE Main: 75 PYQs from different shifts.
  - JEE Advanced: PYQs from 2007–2025 (Pro).
  - NEET: 180 PYQs from 2020–2025.
  - These are built only after the PYQ file has loaded, so each test stays the same every time.
- **Flashcards:** a real 3-D flip. The card lifts towards you, turns on its edge with a light glare and a bigger shadow, and lands on the back, with a small vibration. Reduced motion is respected.
- **Setup after sign-up:** "Setting up your course…" takes about 7 s, with 5 steps that each do real work. A book flips pages while an atom spins, instead of the spinner.
- **Google sign-in "Error 400: redirect_uri_mismatch":** this is a Google Cloud setting, not app code. Steps are in HANDOFF.
