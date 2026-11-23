# v6.7 — Firebase move, removals, parent features, student details, study insights

## Firebase
- New project `jeeforge-v-8bf02` (asia-southeast1 RTDB). Updated: `app.js` JF_CONFIG, CSP in `index.html`, `netlify.toml` auth proxy, `backend/.env.example`.
- Old `commercelab-2269` accounts/data are NOT copied.

## Removed
- Profile "Import Questions (JSON)" card (admin panel bulk import stays).
- Header post-exam log button + modal.
- XP/rank UI (header star, rank badge, XP stat, Rank & XP card, "+N XP", XP in difficulty picker). Streak stays.
- "NEW" tag on Full Mock Test.

## Added
- **Student details form** before first purchase (and before "Ask parent to pay"). Server: `GET/POST /profile/details`, `lib/details.js`; `/create-order` and `/parent-link` return 428 until complete. Editable in Profile → Parent corner.
- **Parent pay link** now SMS'd by Razorpay to the parent's mobile + WhatsApp opens to that number.
- **Parent progress link** (Max plan, from config): `POST /parent-report/link|revoke`, `GET /parent-report/status`, `POST /parent-report/view` (public, rate-limited). Page `parent.html`. Only token hash stored; one live link; dies on revoke, plan lapse or account delete.
- **Mistake reason tags** after every wrong answer (auto "time" on timeout) → Progress "Why you lose marks".
- **Time-sink chapters** (Pro, full_analytics) in Progress.
- **Mock skip & attempt review**: negative-mark loss for all; full review (guesses, skip-if-unsure chapters, missed easy Qs, time sinks) on Max.
- **Countdown study plan** on Home (Pro): week-by-week chapters to exam date, weightage + weak + accuracy; rebuilt weekly; on Max also after each mock.
- New synced keys: jf_activity, jf_chapter_time, jf_mistake_reasons, jf_study_plan, jf_upcoming_exams.
- Rules: `users/$uid/details`, `parent_links`, `parent_tokens` server-only. Privacy + consent text list the new data.

## Tests
- Backend 42/42 (`cd backend && npm test`), incl. details validation, 428 gate, parent SMS, parent link lifecycle.
- Browser smoke: plan card, reason chips, insights, parent corner, details form, mock review, parent.html against local backend.
