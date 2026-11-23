'use strict';
/** Pure plan/price logic. No I/O, so it is easy to unit-test. */

const DAY = 86400000;
const TERMS = ['monthly', 'yearly', 'exam_pass'];
const MIN_CHARGE = 100; // Razorpay minimum: ₹1

function planDef(config, planId) {
  return Object.prototype.hasOwnProperty.call(config.plans, planId) ? config.plans[planId] : null;
}

function rankOf(config, planId) {
  const p = planDef(config, planId);
  return p ? p.rank : 0;
}

function listPrice(config, planId, term) {
  const p = planDef(config, planId);
  if (!p || !TERMS.includes(term)) return null;
  const price = p.prices[term];
  return Number.isInteger(price) && price > 0 ? price : null;
}

function examPassEnd(config) {
  return Date.parse(config.examPassEndsAt);
}

/** Expiry for a new period that starts at `start`. */
function periodEnd(config, term, start) {
  if (term === 'exam_pass') return examPassEnd(config);
  const days = config.durations[term];
  if (!Number.isInteger(days)) throw new Error('Unknown term ' + term);
  return start + days * DAY;
}

/** A plan record is "active" if it is a known paid/trial plan and not expired. */
function activePlan(config, rec, now) {
  if (!rec || !planDef(config, rec.plan) || rec.plan === 'free') return null;
  if (!(rec.planExpiresAt > now)) return null;
  return rec;
}

/** Value (paise) of the unused part of the current plan. Trials are worth 0. */
function unusedCredit(rec, now) {
  if (!rec || !(rec.amountPaid > 0) || rec.term === 'trial') return 0;
  const total = rec.planExpiresAt - rec.planActivatedAt;
  const left = rec.planExpiresAt - now;
  if (!(total > 0) || !(left > 0)) return 0;
  return Math.floor(rec.amountPaid * Math.min(1, left / total));
}

/**
 * Decide what a purchase of (planId, term) means for this user right now.
 * Returns { ok, status, error } or { ok, kind, listAmount, credit, amount }.
 * kind: 'new' | 'extend' (same plan) | 'upgrade' (higher plan, credit applied)
 */
function quote(config, currentRec, planId, term, now) {
  const listAmount = listPrice(config, planId, term);
  if (listAmount == null) return { ok: false, status: 400, error: 'Invalid plan or term' };

  if (term === 'exam_pass') {
    const daysLeft = (examPassEnd(config) - now) / DAY;
    if (daysLeft < (config.minExamPassDays || 14)) {
      return { ok: false, status: 400, error: 'The exam pass is closed for this season. Choose monthly or yearly.' };
    }
  }

  const cur = activePlan(config, currentRec, now);
  if (!cur || cur.term === 'trial') {
    return { ok: true, kind: 'new', listAmount, credit: 0, amount: listAmount };
  }
  const curRank = rankOf(config, cur.plan);
  const newRank = rankOf(config, planId);
  if (newRank < curRank) {
    return {
      ok: false, status: 409,
      error: `You already have ${config.plans[cur.plan].name} until ${new Date(cur.planExpiresAt).toISOString().slice(0, 10)}. You can buy a lower plan after it ends.`
    };
  }
  if (newRank === curRank) {
    if (term === 'exam_pass' && cur.planExpiresAt >= examPassEnd(config)) {
      return { ok: false, status: 409, error: 'Your current plan already lasts past the exam pass end date.' };
    }
    return { ok: true, kind: 'extend', listAmount, credit: 0, amount: listAmount };
  }
  const credit = Math.min(unusedCredit(cur, now), listAmount - MIN_CHARGE);
  return { ok: true, kind: 'upgrade', listAmount, credit: Math.max(0, credit), amount: listAmount - Math.max(0, credit) };
}

/**
 * The plan record to write once an order is paid.
 * Re-checks against the plan as it is *now* (another purchase may have landed meanwhile).
 * Returns { ok, record } or { ok:false, reason }.
 */
function planAfterPayment(config, currentRec, order, paymentId, orderKey, now) {
  const cur = activePlan(config, currentRec, now);
  const curRank = cur && cur.term !== 'trial' ? rankOf(config, cur.plan) : 0;
  const newRank = rankOf(config, order.planId);
  if (cur && cur.term !== 'trial' && newRank < curRank) {
    return { ok: false, reason: 'higher_plan_active' };
  }
  let start = now;
  let end;
  if (cur && cur.term !== 'trial' && cur.plan === order.planId) {
    // Same plan: stack the new period on top of the current one.
    end = order.term === 'exam_pass'
      ? Math.max(cur.planExpiresAt, examPassEnd(config))
      : cur.planExpiresAt + (periodEnd(config, order.term, 0));
    start = cur.planActivatedAt;
  } else {
    end = periodEnd(config, order.term, now);
  }
  return {
    ok: true,
    record: {
      plan: order.planId,
      term: order.term,
      planActivatedAt: start,
      planExpiresAt: end,
      amountPaid: cur && cur.plan === order.planId && cur.term !== 'trial'
        ? (cur.amountPaid || 0) + order.listAmount
        : order.listAmount,
      lastPaymentId: paymentId,
      lastOrderId: orderKey,
      source: order.kind === 'link' ? 'parent_link' : 'checkout',
      updatedAt: now
    }
  };
}

/** Public, client-safe view of the config (served at GET /plans). */
function publicConfig(config, now) {
  const out = JSON.parse(JSON.stringify(config));
  out.examPassOpen = (examPassEnd(config) - now) / DAY >= (config.minExamPassDays || 14);
  out.serverTime = now;
  return out;
}

module.exports = {
  DAY, TERMS, MIN_CHARGE,
  planDef, rankOf, listPrice, periodEnd, activePlan, unusedCredit, quote, planAfterPayment, publicConfig, examPassEnd
};
