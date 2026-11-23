# Phase 4: Question quality

## Done
- **Shuffling:** options are shuffled when each question is shown, in every quiz mode (one hook in `renderQuiz`). PYQ and mocks already used `shuffleQuestion`. Measured answer spread is now 26/25/25/24% instead of 50/29/15/5%.
- **Shuffle safety guard (`jfCanShuffle`):** 188 questions stay unshuffled because their options say things like "all of the above" or their solution names an option letter.
- **Audit tool:** `tools/audit_questions.js` writes `audit/audit_summary.csv`, `audit_issues.csv` and `audit_chapters.csv`.
  - 4,323 questions.
  - 1 duplicate question, 15 with duplicate options, 304 short solutions.
  - 674 chapter labels, 509 of which have fewer than 5 questions.
- **Exam filter (`jfInExam`):**
  - Pools never serve another exam's subject: no Biology for JEE, no Maths for NEET.
  - The removed fallback to "any subject" is gone.
  - JEE Main students no longer get chapters NTA dropped (s-Block, Environmental Chemistry, Chemistry in Everyday Life, Mathematical Reasoning, Surface Chemistry, Polymers).
- **"Report an error in this question"** in every solution. It writes to `question_reports`: users can create their own reports, only admins can read them, and the rules validate each report.
- **Deleted** `DOC_QUESTION_TEMPLATES` and `generateDocQuestion`.

## Not done (needs a subject teacher / content work, not code)
- **Chapter map:** mapping 674 labels to official chapter names. Use `audit_chapters.csv` as the worksheet.
- **New question types:** numerical, multi-correct and matrix-match need new content first. The mock "not enough numericals" admin warning is pending that content.
- **Rewriting the 304 short solutions and fixing the 15 duplicate-option questions.** Their ids are in `audit_issues.csv`.
- **Rebalancing source answer positions.** Not done, because 369 solutions name option letters. The runtime shuffle fixes what students see.
