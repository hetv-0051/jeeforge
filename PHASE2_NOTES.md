# Phase 2: Server-enforced limits

## Files changed
- `backend/lib/usage.js` (new): question, PYQ, mock and AI counters, counted per uid per **IST** day or month. The same question is counted once per day. Paid plans with no limit write nothing. Includes `cleanChat()` and the server-side tutor system prompt.
- `backend/app.js`: new routes `GET /usage/today`, `POST /usage/question`, `POST /usage/mock`. `/ai/chat` now:
  - uses the server system prompt and accepts only user/assistant messages;
  - takes at most 6 messages of at most 1500 chars each;
  - caps answers at 800 tokens;
  - uses the per-plan quota from config, reset on the IST date.
  `/delete-account` also clears `usage/`.
- `backend/test/usage.test.js` (new): 9 tests. Total is now **29/29 passing**.
- `database.rules.json`: `usage` is server-only.
- `index.html`:
  - `renderQuiz()` calls `/usage/question` for every question. This one hook covers practice, chapter, Blitz, Marathon, PYQ, revision, spaced, mistake and booster quiz.
  - `startMockTest()` calls `/usage/mock`.
  - Removed: the Pollinations fallback, the Gemini/Groq key screen and banner, and the "coming soon" doubt popup.
  - The AI Doubt Solver button now opens the real solver. The CSP no longer lists Pollinations, Groq or Gemini.

## How to test
Run `cd backend && npm test`. Then, on staging, as a free user:
1. Answer 30 questions across different modes. The 31st should show the limit wall.
2. Clear site data and sign in again. You should still be blocked.
3. Start 2 mocks. The second should be refused.
4. Ask 4 AI doubts. The 4th should get "used today's AI doubts".

## Unsure / decisions taken
- **Offline:** if the server can't be reached (no network), studying is allowed. This is deliberate, because students on patchy data shouldn't be locked out.
- **Gating is UX for paid users:** the client skips the count for Basic and above, and the server returns unlimited for them anyway.
