# Phase 1: Plans and payments (backend)

## Files changed

| File | Change |
|---|---|
| `backend/plans.config.json` | **New.** The only price, limit and feature table (from the audit's plan config). Adds `trial` (Pro, 7 days) and `minExamPassDays` (14). |
| `backend/lib/plans.js` | **New.** Pure logic for prices, quotes, proration, downgrade block, expiry and exam pass. |
| `backend/lib/billing.js` | **New.** Covers create-order, the parent link, fulfil (captured only, one multi-path write, idempotent on paymentId), refund, failure, the webhook router and the trial. |
| `backend/app.js` | **New.** Express app factory with routes `GET /plans`, `POST /quote`, `/create-order`, `/verify-payment`, `/trial`, `/parent-link`, `/razorpay-webhook`, `/delete-account`, and `/ai/chat` (Phase 2 hardens it). The Max AI quota is now 100/day, from config. |
| `backend/server.js` | Now only wires real Firebase and Razorpay into `app.js`. |
| `backend/scripts/migrate-plus-to-basic.js` | **New.** Renames `plus` to `basic` in `users/*/plan` and `orders/*`. Supports `--dry-run`. |
| `backend/test/*.test.js`, `test/fakes.js` | **New.** 20 tests with an in-memory Firebase and Razorpay. |
| `backend/package.json` | Adds `npm test` and `npm run migrate:plus-to-basic`. |
| `database.rules.json` | `orders`, `payments`, `trials` and `ai_usage` are server-only. |
| `backend/.env.example` | Lists the webhook events and the auto-capture setting. |
| `index.html` | Removed `PLAN_TIERS`, `FEATURE_GATES`, `PLANS`, `PLAN_FEATURES` and `FREE_DAILY_LIMIT = 20`. Prices and limits now load from `GET /plans`. The upgrade sheet shows 3 terms per plan, built from config. The client sends `{planId, term}` and Razorpay uses the amount the server returns. Every `plus` is now `basic`. Old `plus` records are read as `basic`. The profile shows the expiry date. |

## How the money rules work now

- **Price:** the server picks it from `plans.config.json`. Any amount the client sends is ignored, and a test checks this.
- **Captured only:** `authorized` payments return `202 {pending:true}`. The plan is granted when the `payment.captured` webhook arrives. **Turn on auto-capture in Razorpay.**
- **One write:** the plan, the order status and `payments/{paymentId}` are written in a single root `update()`. A replay with the same paymentId does nothing.
- **Same plan again:** the new period is added to the current expiry.
- **Upgrade:** the credit is `amountPaid × unused fraction`, subtracted at create-order. The charge is never below ₹1.
- **Lower plan while a higher one is active:** create-order returns `409`. If a lower-plan order was opened earlier and gets paid after the higher plan lands, it is marked `needs_refund` and the higher plan is kept. **Refund those by hand** (search `orders` for that status).
- **Refund:** `refund.processed` sets the plan to free if that payment granted the current plan. The order is kept with status `refunded`.
- **Trial:** one per uid, stored in `trials/{uid}`. It is refused if a paid plan is active. A trial gives no upgrade credit, and buying any plan replaces it.
- **Exam pass:** expires at `examPassEndsAt`. It is refused when fewer than 14 days remain, and `/plans` returns `examPassOpen:false` then.

## How to test

```bash
cd backend && npm install && npm test        # 20 tests, all pass
```
With Razorpay **test** keys:
1. Deploy the backend and set `backendUrl` (in `index.html` and the CSP).
2. Buy Basic monthly. Check that the checkout shows ₹79 and the badge then says BASIC.
3. Buy Pro monthly. Check that Razorpay shows a credit in the description and a lower amount.
4. Try to buy Basic. You should get a 409 message.
5. Refund the Pro payment in the Razorpay dashboard. The plan should drop to Free within a minute (webhook).
6. Run `npm run migrate:plus-to-basic -- --dry-run`, then run it for real once.

## Unsure / your call

- **Parent link:** there's a backend endpoint only. The "Ask a parent to pay" button is Phase 3 UI.
- **Trial:** there's a backend endpoint only. The "Start 7-day Pro trial" button is Phase 3.
- **Old feature keys:** `isPlanAllowed()` still maps 3 old keys (`pyq_mode`, `exam_booster`, `analytics_full`) to config ids. Phase 3 replaces every call site with `can()`.
- **Features hidden from the plan sheet** because they don't exist yet: weekly adaptive plan, re-plan after mock, written mock review, parent weekly report. They are still in the config, so they turn on once built.
- **Free limit fallback:** the free daily limit falls back to 30 if `/plans` can't load. Phase 2 moves counting to the server.
- **Old prices in the Play store screenshots:** they need retaking with real progress (Phase 6).
- **Proration uses list value:** an upgrade credit uses the list price of the old plan's period, not the discounted amount actually charged. This is consistent and simple. Tell me if you prefer "amount actually charged".
