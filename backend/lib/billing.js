'use strict';
/**
 * Billing service. All I/O goes through injected deps so tests can use fakes:
 *   db   – firebase-admin Database (ref(path).get/set/update/transaction)
 *   rzp  – Razorpay SDK instance (orders.create, payments.fetch, paymentLink.create)
 *   config – plans.config.json
 *   now  – () => epoch ms
 */
const P = require('./plans');

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function createBilling({ db, rzp, config, now = () => Date.now(), log = console }) {
  const val = async (path) => (await db.ref(path).get()).val();

  // v7.9: planId may also be an add-on id (config.addons), bought on top of a paid plan.
  // v8.3: the price depends on the student's class (users/{uid}/cls): Class 11, Class 12 or Dropper.
  async function studentCls(uid) { const r = await val(`users/${uid}/cls`); return (r && P.normCls(r.cls)) || '12'; }
  async function quoteFor(uid, planId, term) {
    const sc = await studentCls(uid);
    const q = P.addonDef(config, planId)
      ? P.quoteAddon(config, await val(`users/${uid}/plan`), await val(`users/${uid}/addons/${planId}`), planId, term, now(), sc)
      : P.quote(config, await val(`users/${uid}/plan`), planId, term, now(), sc);
    if (!q.ok) throw new HttpError(q.status, q.error);
    return { ...q, studentCls: sc };
  }
  const productName = (planId) => (P.addonDef(config, planId) || config.plans[planId]).name;

  /** POST /create-order */
  async function createOrder(uid, planId, term) {
    const q = await quoteFor(uid, planId, term);
    const order = await rzp.orders.create({
      amount: q.amount,
      currency: config.currency,
      receipt: `jf_${planId}_${term}_${now()}`.slice(0, 40),
      notes: { uid, planId, term }
    });
    await db.ref(`orders/${order.id}`).set({
      uid, planId, term, kind: 'checkout', quoteKind: q.kind, ...(q.addon ? { addon: true } : { cls: q.cls, studentCls: q.studentCls }),
      listAmount: q.listAmount, credit: q.credit, amount: q.amount,
      status: 'created', createdAt: now()
    });
    return { orderId: order.id, amount: q.amount, listAmount: q.listAmount, credit: q.credit, currency: config.currency };
  }

  /** POST /parent-link – Razorpay Payment Link a parent can pay over WhatsApp. */
  async function createParentLink(uid, planId, term, parent) {
    const q = await quoteFor(uid, planId, term);
    // With saved student details, Razorpay also texts/emails the link to the parent directly.
    const contact = parent && parent.mobile ? {
      customer: { name: parent.name, contact: '+91' + parent.mobile, ...(parent.email ? { email: parent.email } : {}) },
      notify: { sms: true, email: !!parent.email }
    } : {};
    const link = await rzp.paymentLink.create({
      ...contact,
      amount: q.amount,
      currency: config.currency,
      description: `JEEForge ${productName(planId)} (${term.replace(/_/g, ' ')})`,
      expire_by: Math.floor(now() / 1000) + 7 * 86400,
      reminder_enable: true,
      notes: { uid, planId, term }
    });
    await db.ref(`orders/${link.id}`).set({
      uid, planId, term, kind: 'link', quoteKind: q.kind, ...(q.addon ? { addon: true } : { cls: q.cls, studentCls: q.studentCls }),
      listAmount: q.listAmount, credit: q.credit, amount: q.amount,
      status: 'created', createdAt: now()
    });
    return { url: link.short_url, amount: q.amount, expiresAt: (Math.floor(now() / 1000) + 7 * 86400) * 1000 };
  }

  /**
   * Grant the plan for a captured payment. Idempotent on paymentId.
   * Plan, order status and payment record are written in ONE multi-path update.
   */
  async function fulfill(orderKey, payment) {
    if (!payment || payment.status !== 'captured') return { result: 'not_captured' };
    if (!/^[A-Za-z0-9_]{1,64}$/.test(String(payment.id || ''))) throw new HttpError(400, 'Bad payment id');
    if (await val(`payments/${payment.id}`)) return { result: 'already' };

    const order = await val(`orders/${orderKey}`);
    if (!order) throw new HttpError(404, 'Unknown order');
    if (payment.amount !== order.amount || payment.currency !== config.currency) {
      log.error('amount mismatch', orderKey, payment.id);
      await db.ref(`orders/${orderKey}/status`).set('amount_mismatch');
      throw new HttpError(400, 'Amount mismatch');
    }

    // v7.6: claim the payment atomically. The browser's /verify-payment and Razorpay's webhook often arrive together;
    // without this both could pass the check above and extend the plan twice. A claim left by a crashed run is retried after 2 min.
    const t = now();
    const claim = await db.ref(`payments/${payment.id}`).transaction((cur) => {
      if (cur && !(cur.status === 'processing' && cur.claimedAt < t - 120000)) return undefined;
      return { status: 'processing', claimedAt: t, orderKey, uid: order.uid };
    });
    if (!claim.committed) return { result: 'already' };

    const updates = {
      [`payments/${payment.id}`]: { orderKey, uid: order.uid, amount: payment.amount, at: t, refunded: false },
      [`orders/${orderKey}/paymentId`]: payment.id,
      [`orders/${orderKey}/paidAt`]: t
    };
    if (order.addon && P.addonDef(config, order.planId)) {
      const rec = P.addonAfterPayment(config, await val(`users/${order.uid}/addons/${order.planId}`), order, payment.id, orderKey, t);
      updates[`orders/${orderKey}/status`] = 'paid';
      updates[`users/${order.uid}/addons/${order.planId}`] = rec;
      await db.ref().update(updates);
      return { result: 'activated', addon: order.planId, record: rec };
    }
    const decision = P.planAfterPayment(config, await val(`users/${order.uid}/plan`), order, payment.id, orderKey, t);
    if (!decision.ok) {
      // Money taken but a higher plan is already active (e.g. two tabs). Flag for manual refund.
      updates[`orders/${orderKey}/status`] = 'needs_refund';
      await db.ref().update(updates);
      log.error('needs_refund', orderKey, decision.reason);
      return { result: 'needs_refund' };
    }
    updates[`orders/${orderKey}/status`] = 'paid';
    updates[`users/${order.uid}/plan`] = decision.record;
    await db.ref().update(updates);
    return { result: 'activated', plan: decision.record };
  }

  /** POST /verify-payment (called by the browser right after checkout). */
  async function verifyAndFulfill(uid, orderId, paymentId) {
    const order = await val(`orders/${orderId}`);
    if (!order || order.uid !== uid) throw new HttpError(403, 'Order does not belong to you');
    const payment = await rzp.payments.fetch(paymentId);
    if (payment.order_id !== orderId) throw new HttpError(400, 'Payment/order mismatch');
    if (payment.status === 'authorized') return { pending: true }; // webhook will finish it once captured
    if (payment.status !== 'captured') throw new HttpError(400, 'Payment not successful');
    const r = await fulfill(orderId, payment);
    if (r.result === 'needs_refund') throw new HttpError(409, 'You already have a higher plan. This payment will be refunded.');
    return { success: true };
  }

  async function onRefund(refund) {
    const pay = await val(`payments/${refund.payment_id}`);
    if (!pay) return { result: 'unknown_payment' };
    const updates = {
      [`payments/${refund.payment_id}/refunded`]: true,
      [`payments/${refund.payment_id}/refundId`]: refund.id,
      [`orders/${pay.orderKey}/status`]: 'refunded'
    };
    const cur = await val(`users/${pay.uid}/plan`);
    if (cur && cur.lastPaymentId === refund.payment_id) {
      updates[`users/${pay.uid}/plan`] = { plan: 'free', planExpiresAt: 0, revokedAt: now(), revokedPaymentId: refund.payment_id };
    }
    const addons = (await val(`users/${pay.uid}/addons`)) || {};
    Object.keys(addons).forEach((id) => {
      if (addons[id] && addons[id].lastPaymentId === refund.payment_id) {
        updates[`users/${pay.uid}/addons/${id}`] = { expiresAt: 0, revokedAt: now(), revokedPaymentId: refund.payment_id };
      }
    });
    await db.ref().update(updates);
    return { result: 'revoked' };
  }

  async function onPaymentFailed(payment) {
    if (!payment.order_id) return { result: 'ignored' };
    const ref = db.ref(`orders/${payment.order_id}/status`);
    const tx = await ref.transaction((s) => (s === 'created' ? 'failed' : undefined));
    return { result: tx.committed ? 'marked_failed' : 'ignored' };
  }

  /** Route a verified webhook event. */
  async function handleWebhook(event) {
    const pl = event.payload || {};
    switch (event.event) {
      case 'payment.captured':
      case 'order.paid': {
        const p = pl.payment && pl.payment.entity;
        if (!p || !p.order_id) return { result: 'ignored' };
        if (!(await val(`orders/${p.order_id}`))) return { result: 'ignored' }; // e.g. payment-link orders
        return fulfill(p.order_id, p);
      }
      case 'payment_link.paid': {
        const link = pl.payment_link && pl.payment_link.entity;
        const p = pl.payment && pl.payment.entity;
        if (!link || !p) return { result: 'ignored' };
        return fulfill(link.id, p);
      }
      case 'refund.processed':
        return onRefund(pl.refund.entity);
      case 'payment.failed':
        return onPaymentFailed(pl.payment.entity);
      default:
        return { result: 'ignored' };
    }
  }

  /** POST /trial – one 7-day Pro trial per account. */
  async function startTrial(uid) {
    const t = now();
    const cur = P.activePlan(config, await val(`users/${uid}/plan`), t);
    if (cur && cur.term !== 'trial') throw new HttpError(409, 'You already have a paid plan.');
    const claim = await db.ref(`trials/${uid}`).transaction((v) => (v ? undefined : { startedAt: t }));
    if (!claim.committed) throw new HttpError(409, 'You have already used your free trial.');
    const { planId, days } = config.trial;
    const record = {
      plan: planId, term: 'trial', planActivatedAt: t, planExpiresAt: t + days * P.DAY,
      amountPaid: 0, source: 'trial', updatedAt: t
    };
    await db.ref(`users/${uid}/plan`).set(record);
    return { plan: record };
  }

  return { createOrder, createParentLink, fulfill, verifyAndFulfill, handleWebhook, startTrial, quoteFor };
}

module.exports = { createBilling, HttpError };
