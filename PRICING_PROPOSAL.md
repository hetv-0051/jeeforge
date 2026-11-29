# JEEForge pricing proposal (v7.9, 2026-11-25)
**Decided:** Option A plus a higher Pro tier — Free · Plus ₹99/mo, ₹699, ₹1,199 · Pro ₹199/mo, ₹1,199, ₹1,999 · Parent add-on +₹49/mo, +₹299, +₹499. Built in v7.9 (see HANDOFF_v7.9.md §1).
The text below is the original proposal.
IMPROVEMENTS.md #3 asked for: **Free · Pro · Exam Pass, with Max as a parent add-on.**

## 1. What we sell today
| Plan | Monthly | Yearly | Exam pass (till 31 May 2027) | What it adds |
|---|---|---|---|---|
| Free | ₹0 | — | — | 30 questions/day, 10 PYQs/day, 1 mock/month, 3 AI doubts/day, Physics formulas |
| Basic | ₹79 | ₹599 | ₹349 | Unlimited practice + JEE Main/NEET PYQs, all formulas, chapter accuracy, 2 mocks/month, 10 AI doubts |
| Pro | ₹149 | ₹1,199 | ₹699 | + JEE Advanced PYQs, all mocks, analytics, concept notes, weak-chapter drills, rank estimate, 30 AI doubts |
| Max | ₹299 | ₹2,199 | ₹1,299 | + mock review report, replan after mock, college list, parent report, 100 AI doubts |

That is 4 plans × 3 terms = **9 prices** on one screen. Students compare Basic vs Pro vs Max feature by feature
before they buy anything. Too much.

## 2. What the market looks like (checked 25 Nov 2026)
- **PYQs are free elsewhere.** MARKS gives JEE/NEET PYQs free, so "pay to see PYQs" (our Basic) is weak.
- **Test series are one-time payments for an exam season.** PW online test series about ₹799–1,099 one-time,
  PW REAL test series ₹3,999–5,499; ALLEN online test series about ₹12,000; MathonGo/Quizrr about ₹8,990 (discounted, older listing).
- **Students pay once, parents pay big.** One-time "till the exam" passes are the norm. Monthly is the try-it option.
- **Play billing later:** Google Play takes a service fee on in-app sales; in India, user-choice (alternative) billing
  lowers it by 4 percentage points. Website payments through Razorpay cost about 2% plus GST on the fee.

Sources: marksforpc.in (MARKS is free), pw.live test-series pages, allen.in Leader online test series page,
academycheck.com comparison (MathonGo), support.google.com/googleplay/android-developer/answer/13306652.

## 3. Recommended: Option A — Free · Pro · Exam Pass · Parent add-on
| | Free | Pro (monthly) | **Exam Pass** (once, till your exam) | Parent add-on |
|---|---|---|---|---|
| Price | ₹0 | **₹99 / month** | **₹699** for 2027 exams · **₹1,199** for 2028 (Class 11) | **+₹299 once** with Exam Pass, or +₹50/month with Pro |
| Practice questions | 30 a day | Unlimited | Unlimited | — |
| PYQs (JEE Main, NEET) | 10 a day, mixed into practice | All, by paper | All, by paper | — |
| JEE Advanced PYQs | — | ✓ | ✓ | — |
| Mock tests | 1 a month | All series | All series | — |
| AI doubts | 3 a day | 30 a day | 30 a day | — |
| Formula notes | **All subjects** (was Physics only) | ✓ | ✓ | — |
| Chapter accuracy | **✓** (was Basic) | ✓ | ✓ | — |
| Concept notes, weak-chapter drills, spaced revision, full analytics, rank estimate, Exam Booster, countdown plan | — | ✓ | ✓ | — |
| Mock review report, replan after a mock | — | **✓** (was Max) | **✓** (was Max) | — |
| Parent weekly report, college list | — | — | — | ✓ |
| 7-day free trial | — | ✓ (no card, website) | — | — |

**Why**
- **One student plan.** Pro and Exam Pass unlock the same things; the only choice is "pay monthly" or "pay once till
  the exam". No feature comparison table needed.
- **₹99/month** is an easy first payment. **₹699 once** is below a PW test series (₹799–1,099) but includes practice,
  all PYQs, mocks, analytics and AI doubts, so it is easy to explain: "less than one test series, everything included".
- **Free stays useful** (daily 10, 30 questions, all formulas, chapter accuracy): it competes with free PYQ apps and
  brings students in; the reasons to pay are mocks, unlimited practice, Advanced PYQs, analytics and AI.
- **Parents get their own thing.** The parent report and college list are what parents care about. Selling them as an
  add-on ("+₹299 for parent reports till the exam") gives a second, bigger cheque from the parent without making the
  student plan expensive. The "Ask a parent to pay" WhatsApp link can offer "Exam Pass + Parent add-on ₹998".
- **Mock review and replan move into Pro.** They are study features, not parent features; holding them back made Max
  look like "Pro but complete".

**What changes for people who already paid:** nothing until their plan ends. Basic and Max keep working until their
expiry date; they just stop being sold. Renewals are offered as Pro / Exam Pass.

**Technical plan (once you pick):**
- `plans.config.json`: Basic and Max get no prices (still valid for existing buyers).
- Pro: `monthly` 9900, `exam_pass` 69900, new `exam_pass_2028` 119900 with its own end date.
- "Max" becomes "Pro + Parent" (rank 3): `monthly` 14900, `exam_pass` 99800.
- Move `formula_all` and `chapter_analytics` to free; `mock_review_report` and `replan_after_mock` to pro.
- Update the pricing window, `/plans` website and tests. The server already credits unused days on upgrade.
- The Play app still shows no prices (store mode). Play Billing (user-choice billing) is a separate later step.

## 4. Other options
- **Option B — cheaper:** Pro ₹79/month, Exam Pass ₹499 (2027) / ₹899 (2028), Parent add-on +₹199. Easier to sell, half
  the money per student. Pick if early installs convert badly.
- **Option C — keep yearly instead of exam passes:** Pro ₹99/month or ₹799/year; Parent +₹299/year. Simpler for Class 11
  students; but most JEE/NEET students think in "till my exam", not "a year".
- **Option D — keep today's 4 plans** and only change the screen (show Pro first, hide Basic/Max behind "More plans").

## 5. Decide
1. Option A, B, C or D (or your own numbers).
2. Is ₹1,199 for a 2028 Exam Pass (Class 11) OK, or should Class 11 just use monthly?
3. Free plan: OK to give all formula notes and chapter accuracy free?
