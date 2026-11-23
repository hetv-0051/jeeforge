# Phase 3: Client gating and paywall

## Changes (index.html)
- **Gating helpers:**
  - `can(feature)` reads the server-loaded plan against the config from `/plans`.
  - `jfRequire(feature)` opens the paywall when a feature is locked.
  - `jfLockedCardHTML()` draws an inline lock card.
- **Gates:**
  - Exam Booster (Pro).
  - Spaced revision (Pro).
  - JEE Advanced PYQs (Pro).
  - Rank estimate and college list (Max). For other plans the whole estimator shows a lock card.
  - Formula notes: free users get Physics; all subjects need Basic.
  - Mistake-book practice: free users get their last 50 mistakes.
- **Paywall:**
  - "Start 7-day Pro trial" button (shown to free users; the server refuses a second trial).
  - "Ask a parent to pay" on each plan. It creates a Razorpay link and opens the native share sheet or WhatsApp.
  - The sheet scrolls to Pro, and plans below the current one say "Included in your current plan".
- **Expiry reminder:** a toast appears once a day when 3 or fewer days are left.
- **Old claims removed:** no "guarantee", "1-on-1", "community" or "coming soon" text is left in the UI.

## Not done
- Finer analytics gating inside the Progress tab (time per question vs chapter accuracy). The current sections show for everyone except the rank estimator.
- There are no separate "weak-chapter drill" or "concept notes" screens to gate. They are listed in the plan sheet because they map to existing weak-chapter selection and the per-question concept text.

## Test
Run `node tools/e2e_paywall_test.js`. It needs Playwright and uses a fake Firebase, backend and Razorpay. It reaches the app through a stub route, so edit the file paths at the top of the script first.
