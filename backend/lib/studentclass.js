'use strict';
/**
 * v8.3 Student class: "11" | "12" | "drop" (Dropper = both classes). Asked at onboarding; decides which chapters the
 * student sees on the Free plan and which class price they pay.
 *   users/{uid}/cls = { cls, setAt, changes }   (server-written only; the student can read it)
 * Changing it: the first choice is free; 11 → 12 (next school year) is always allowed; any other change is allowed once
 * (a wrong tap at onboarding). After that, support can change it.
 */
const P = require('./plans');

function createStudentClass({ db, config, now = () => Date.now() }) {
  const val = async (p) => (await db.ref(p).get()).val();

  async function get(uid) {
    const r = await val(`users/${uid}/cls`);
    return r && P.normCls(r.cls) ? r : null;
  }

  async function set(uid, cls) {
    const c = P.normCls(cls);
    if (!c) return { status: 400, error: 'Choose Class 11, Class 12 or Dropper' };
    let refused = null, first = false;
    const tx = await db.ref(`users/${uid}/cls`).transaction((cur) => {
      if (!cur || !P.normCls(cur.cls)) { first = true; return { cls: c, setAt: now(), changes: 0 }; }
      first = false;
      if (cur.cls === c) { refused = null; return undefined; }
      if (cur.cls === '11' && c === '12') return { cls: c, setAt: now(), changes: cur.changes || 0, movedUpAt: now() };
      if ((cur.changes || 0) < 1) return { cls: c, setAt: now(), changes: (cur.changes || 0) + 1 };
      refused = 'Your class was already changed once. Write to support to change it again.';
      return undefined;
    });
    if (refused) return { status: 409, error: refused };
    if (first && tx.committed) await db.ref('stats/enrolled').transaction((n) => (n || 0) + 1);   // v8.3 in-app rank base
    const rec = tx.committed ? tx.snapshot.val() : await get(uid);
    return { success: true, ...(await status(uid, rec)) };
  }

  /** { cls, changes, access: ["11","12"], plan class, add-on } — what the app needs to filter chapters. */
  async function status(uid, known) {
    const rec = known === undefined ? await get(uid) : known;
    const own = rec ? rec.cls : null;
    const t = now();
    const planRec = await val(`users/${uid}/plan`);
    const addons = (await val(`users/${uid}/addons`)) || {};
    const cur = P.activePlan(config, planRec, t);
    return {
      cls: own, changes: rec ? rec.changes || 0 : 0,
      planCls: cur ? P.planClass(cur, own) : null,
      otherClassAddon: P.addonActive(addons.otherclass, t),
      access: P.classAccess(config, planRec, addons, own, t)
    };
  }

  return { get, set, status };
}

module.exports = { createStudentClass };
