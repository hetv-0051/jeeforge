# JEEForge improvement plan (from the honest review, 2026-11-25)
Priority order. "Claude" = can be built in code; "Owner" = needs your decision or account setup.

## Top 5 first
1. ✅ Done in v7.8 (see HANDOFF_v7.8.md). Simpler start (Claude): Google sign-in in one tap, then exam + class only. Ask for date of birth and details only when needed (AI doubts, payment). One welcome screen with "Start your first 10 questions"; the tour moves to Profile. Home shows one main action, "Today's 10".
2. ✅ Done in v7.8. Better free limit (Claude): when the 30-a-day limit is reached, offer "Review today's mistakes" or concept notes instead of an upgrade wall.
3. ✅ Done in v7.9 (owner picked: Free · Plus · Pro, monthly or exam pass, + Parent add-on; see PRICING_PROPOSAL.md). Simpler plans (Owner decides prices): Free · Pro · Exam Pass, with Max as a parent add-on.
4. ✅ Built in v7.9 (owner fills 3 Firebase values to switch it on; see HANDOFF_v7.9.md). Daily notifications (Claude + Owner setup: Firebase Cloud Messaging, Play update): streak reminder at a time the student picks.
5. PYQs as text from the official NTA / JEE Advanced PDFs (big job, several sessions): sharper, searchable, less data, and it removes the coaching-booklet copyright risk.

## Next
- ✅ v7.9 Practice: 3 big choices (practise a chapter / take a test / revise mistakes), the rest under "More". Search by chapter or topic.
- ✅ v7.9 Tests: mini mocks (15 questions / 30 min); mock result shows "Do these 3 things next" with one-tap drills.
- Paying: "Send to parent" WhatsApp message with the payment link (website only); later, Google Play Billing (India user-choice billing).
- Motivation: streak freeze (✅ v7.9: now visible on the streak card), weekly XP leagues (not yet).
- Language: Hindi (Owner reviews the translation).
- Polish: every error says what to do next; larger-text option; 44 px buttons.
- Trust: About-us story, teacher-reviewed solutions for the top 500 PYQs, real reviews after the beta.
- Under the hood: privacy-friendly analytics (signed up, first question, came back day 1 and week 1, paid), split app.js into modules, Firebase Blaze daily backups.
