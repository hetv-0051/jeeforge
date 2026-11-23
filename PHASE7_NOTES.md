# Phase 7: Compliance

- **Billing decision: option (c).** The Play app has no purchase UI: `JF_IS_PLAY_BUILD` hides the paywall, trial, parent link and lock-card buy buttons. Plans are sold on the website only, and existing web plans work in the app.
- **Age gate:**
  - After sign-in the app asks for a date of birth once, through `POST /profile/dob`. The server writes it, so it cannot be changed from the client.
  - Under 18: a "parent approval" sheet. The student enters a parent's email or mobile, `POST /consent/request` creates a single-use link that expires after 14 days, and the student shares it on WhatsApp.
  - The parent opens `consent.html`, enters their name and relationship, and confirms. `POST /consent/confirm` records it with a timestamp. Only a hash of the token is stored.
  - Until consent: practice works, but cloud sync is paused and `/ai/chat` returns 451 with a prompt to get approval.
- **Legal pages:** `privacy.html` and `terms.html` now cover Groq, Razorpay, Firebase, the age gate and parental consent, usage counters, error reports, terms, trial, parent payment links and the under-18 rules. Pollinations is no longer mentioned.
  - **TODOs left for you:** `SUPPORT_EMAIL`, `EFFECTIVE_DATE`, `GRIEVANCE_OFFICER_NAME`, `JURISDICTION_CITY`.
- **Rules:** `consents` and `consent_tokens` are server-only. `users/{uid}/age` can only be written by the server.
- **Tests:** 33/33 backend tests pass (4 new consent tests). The end-to-end test `tools/e2e_full_test.js` covers phases 1–7.
- **Legal caution:** a link sent to a parent is reasonable, but it is not strong identity verification (for example DigiLocker). Get a lawyer's view before 13 May 2027.
