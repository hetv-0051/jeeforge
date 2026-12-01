'use strict';
/** Pure plan/price logic. No I/O, so it is easy to unit-test. */

const DAY = 86400000;
const TERMS = ['monthly', 'yearly', 'exam_pass', 'exam_pass_next'];
const PASS_TERMS = ['exam_pass', 'exam_pass_next'];   // v7.9: this season's exam and next year's
const MIN_CHARGE = 100; // Razorpay minimum: ₹1

function planDef(config, planId) {
  return Object.prototype.hasOwnProperty.call(config.plans, planId) ? config.plans[planId] : null;
}

function rankOf(config, planId) {
  const p = planDef(config, planId);
  return p ? p.rank : 0;
}

/* ── v8.3 classes: a plan is bought for one class ("11", "12") or for both ("drop" = Dropper). ──
   config.classes = { "11": {...}, "12": {...}, "drop": {...} }; plans.<id>.classPrices.<cls>.<term> overrides
   plans.<id>.prices (which are the Class 12 prices). Plan records carry `cls`; older records have none and count as
   the student's own class (users/{uid}/cls). */
const CLASSES = ['11', '12', 'drop'];
const normCls = (c) => (CLASSES.includes(String(c)) ? String(c) : null);
function listPrice(config, planId, term, cls) {
  const p = planDef(config, planId);
  if (!p || !TERMS.includes(term)) return null;
  const c = normCls(cls);
  const table = c && p.classPrices && p.classPrices[c] ? p.classPrices[c] : p.prices;
  const price = (table || {})[term];
  return Number.isInteger(price) && price > 0 ? price : null;
}
/** The class a plan record covers ("11" | "12" | "drop"); old records → the student's class (default "12"). */
function planClass(rec, studentCls) { return normCls(rec && rec.cls) || normCls(studentCls) || '12'; }
/** Classes ("11"/"12") a student may open: own class (Dropper = both), the plan's class, and the other-class add-on. */
function classAccess(config, planRec, addons, studentCls, now) {
  const set = new Set();
  const own = normCls(studentCls);
  if (own === 'drop') { set.add('11'); set.add('12'); } else if (own) set.add(own); else set.add('12');
  const cur = activePlan(config, planRec, now);
  if (cur) {
    const pc = planClass(cur, own);
    if (pc === 'drop') { set.add('11'); set.add('12'); } else set.add(pc);
    if (addonActive(addons && addons.otherclass, now) && cur.term !== 'trial') { set.add('11'); set.add('12'); }
  }
  return ['11', '12'].filter((c) => set.has(c));
}

function examPassEnd(config, term) {
  return Date.parse(term === 'exam_pass_next' ? config.examPassNextEndsAt : config.examPassEndsAt);
}
const isPass = (term) => PASS_TERMS.includes(term);
function passClosed(config, term, now) {
  const end = examPassEnd(config, term);
  return !(end > 0) || (end - now) / DAY < (config.minExamPassDays || 14);
}

/** Expiry for a new period that starts at `start`. */
function periodEnd(config, term, start) {
  if (isPass(term)) return examPassEnd(config, term);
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
function quote(config, currentRec, planId, term, now, cls) {
  cls = normCls(cls) || '12';
  const listAmount = listPrice(config, planId, term, cls);
  if (listAmount == null) return { ok: false, status: 400, error: 'Invalid plan or term' };

  if (isPass(term) && passClosed(config, term, now)) {
    return { ok: false, status: 400, error: 'This exam pass is closed. Choose another option.' };
  }

  const cur = activePlan(config, currentRec, now);
  if (!cur || cur.term === 'trial') {
    return { ok: true, kind: 'new', listAmount, credit: 0, amount: listAmount, cls };
  }
  const curRank = rankOf(config, cur.plan);
  const newRank = rankOf(config, planId);
  if (newRank < curRank) {
    return {
      ok: false, status: 409,
      error: `You already have ${config.plans[cur.plan].name} until ${new Date(cur.planExpiresAt).toISOString().slice(0, 10)}. You can buy a lower plan after it ends.`
    };
  }
  // v8.3: same plan, other class. Dropper (both classes) is an upgrade with credit; going from Dropper to one class is
  // refused while Dropper lasts; 11 → 12 (next school year) starts the new class with the unused value as credit.
  const curCls = planClass(cur, cls);
  if (newRank === curRank && curCls !== cls) {
    if (curCls === 'drop') return { ok: false, status: 409, error: 'Your plan already covers Class 11 and 12. You can buy a one-class plan after it ends.' };
    const credit = Math.min(unusedCredit(cur, now), listAmount - MIN_CHARGE);
    return { ok: true, kind: 'upgrade', listAmount, credit: Math.max(0, credit), amount: listAmount - Math.max(0, credit), cls };
  }
  if (newRank === curRank) {
    if (isPass(term) && cur.planExpiresAt >= examPassEnd(config, term)) {
      return { ok: false, status: 409, error: 'Your current plan already lasts past the exam pass end date.' };
    }
    return { ok: true, kind: 'extend', listAmount, credit: 0, amount: listAmount, cls };
  }
  const credit = Math.min(unusedCredit(cur, now), listAmount - MIN_CHARGE);
  return { ok: true, kind: 'upgrade', listAmount, credit: Math.max(0, credit), amount: listAmount - Math.max(0, credit), cls };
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
  const ocls = normCls(order.cls) || '12';
  if (cur && cur.term !== 'trial' && cur.plan === order.planId && planClass(cur, order.studentCls || ocls) !== ocls) {
    if (planClass(cur, order.studentCls || ocls) === 'drop') return { ok: false, reason: 'higher_plan_active' };
    end = periodEnd(config, order.term, now);   // new class: starts now (credit was given on the price / Play days)
  } else if (cur && cur.term !== 'trial' && cur.plan === order.planId) {
    // Same plan: stack the new period on top of the current one.
    end = isPass(order.term)
      ? Math.max(cur.planExpiresAt, examPassEnd(config, order.term))
      : cur.planExpiresAt + (periodEnd(config, order.term, 0));
    start = cur.planActivatedAt;
  } else {
    end = periodEnd(config, order.term, now);
  }
  return {
    ok: true,
    record: {
      plan: order.planId,
      cls: ocls,
      term: order.term,
      planActivatedAt: start,
      planExpiresAt: end,
      amountPaid: cur && cur.plan === order.planId && cur.term !== 'trial' && planClass(cur, order.studentCls || ocls) === ocls
        ? (cur.amountPaid || 0) + order.listAmount
        : order.listAmount,
      lastPaymentId: paymentId,
      lastOrderId: orderKey,
      source: order.kind === 'link' ? 'parent_link' : 'checkout',
      updatedAt: now
    }
  };
}

/* ── v7.9 add-ons (e.g. "parent": parent weekly report + college list) ──
   An add-on is bought on top of a paid plan (rank ≥ addons.<id>.requires) and stored at users/{uid}/addons/{id}
   = { term, activatedAt, expiresAt, amountPaid, lastPaymentId, lastOrderId, source, updatedAt }. Server-written only. */
function addonDef(config, id) {
  return config.addons && Object.prototype.hasOwnProperty.call(config.addons, id) ? config.addons[id] : null;
}
function addonPrice(config, id, term) {
  const a = addonDef(config, id);
  if (!a || !TERMS.includes(term)) return null;
  const price = (a.prices || {})[term];
  return Number.isInteger(price) && price > 0 ? price : null;
}
const addonActive = (rec, now) => !!(rec && typeof rec.expiresAt === 'number' && rec.expiresAt > now);

function quoteAddon(config, planRec, addonRec, id, term, now, studentCls) {
  const a = addonDef(config, id);
  const listAmount = addonPrice(config, id, term);
  if (!a || listAmount == null) return { ok: false, status: 400, error: 'Invalid add-on or term' };
  if (isPass(term) && passClosed(config, term, now)) return { ok: false, status: 400, error: 'This exam pass is closed. Choose another option.' };
  const cur = activePlan(config, planRec, now);
  if (cur && (a.includedWith || []).includes(cur.plan)) return { ok: false, status: 409, error: 'Your ' + config.plans[cur.plan].name + ' plan already includes this.' };
  const need = a.requires || 'basic';
  if (!cur || cur.term === 'trial' || rankOf(config, cur.plan) < rankOf(config, need)) {
    return { ok: false, status: 409, error: 'The ' + a.name + ' needs an active ' + config.plans[need].name + ' or higher plan. Buy that first.' };
  }
  if (id === 'otherclass' && (planClass(cur, studentCls) === 'drop' || normCls(studentCls) === 'drop')) {
    return { ok: false, status: 409, error: 'You already have Class 11 and 12.' };
  }
  if (isPass(term) && addonActive(addonRec, now) && addonRec.expiresAt >= examPassEnd(config, term)) {
    return { ok: false, status: 409, error: 'Your ' + a.name + ' already lasts past this date.' };
  }
  return { ok: true, kind: addonActive(addonRec, now) ? 'extend' : 'new', addon: true, listAmount, credit: 0, amount: listAmount };
}

/** The add-on record to write once its order is paid (same-add-on periods stack, like plans). */
function addonAfterPayment(config, addonRec, order, paymentId, orderKey, now) {
  const active = addonActive(addonRec, now);
  const end = isPass(order.term)
    ? Math.max(active ? addonRec.expiresAt : 0, examPassEnd(config, order.term))
    : (active ? addonRec.expiresAt : now) + periodEnd(config, order.term, 0);
  return {
    term: order.term,
    activatedAt: active ? (addonRec.activatedAt || now) : now,
    expiresAt: end,
    amountPaid: (active ? (addonRec.amountPaid || 0) : 0) + order.listAmount,
    lastPaymentId: paymentId,
    lastOrderId: orderKey,
    source: order.kind === 'link' ? 'parent_link' : 'checkout',
    updatedAt: now
  };
}

/** One answer to "may this user use <feature>?", for server code (parent report, …). */
function featureAllowed(config, planRec, addons, feature, now) {
  const cur = activePlan(config, planRec, now);
  const plan = cur ? cur.plan : 'free';
  const ids = Object.keys(config.addons || {});
  for (const id of ids) {
    const a = config.addons[id];
    if (!(a.features || []).includes(feature)) continue;
    if ((a.includedWith || []).includes(plan)) return true;
    return addonActive(addons && addons[id], now) && rankOf(config, plan) >= rankOf(config, a.requires || 'basic');
  }
  const min = config.features[feature];
  if (!min) return true;
  return rankOf(config, plan) >= rankOf(config, min);
}

/** Public, client-safe view of the config (served at GET /plans). */
function publicConfig(config, now) {
  const out = JSON.parse(JSON.stringify(config));
  out.examPassOpen = !passClosed(config, 'exam_pass', now);
  out.examPassNextOpen = !!config.examPassNextEndsAt && !passClosed(config, 'exam_pass_next', now);
  out.serverTime = now;
  return out;
}

module.exports = {
  DAY, TERMS, PASS_TERMS, MIN_CHARGE, CLASSES, normCls, planClass, classAccess,
  planDef, rankOf, listPrice, periodEnd, activePlan, unusedCredit, quote, planAfterPayment, publicConfig, examPassEnd,
  addonDef, addonPrice, addonActive, quoteAddon, addonAfterPayment, featureAllowed
};
