'use strict';
/** In-memory stand-ins for firebase-admin Database/Auth and the Razorpay SDK. */

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const split = (p) => String(p || '').split('/').filter(Boolean);

class FakeDb {
  constructor(data = {}) { this.data = clone(data); this.writes = []; }
  _get(parts) { let n = this.data; for (const k of parts) { if (n == null || typeof n !== 'object') return null; n = n[k]; } return n === undefined ? null : n; }
  _set(parts, v) {
    if (!parts.length) { this.data = v == null ? {} : clone(v); return; }
    let n = this.data;
    for (const k of parts.slice(0, -1)) { if (n[k] == null || typeof n[k] !== 'object') n[k] = {}; n = n[k]; }
    const last = parts[parts.length - 1];
    if (v === null || v === undefined) delete n[last]; else n[last] = clone(v);
  }
  ref(path) {
    const db = this; const parts = split(path);
    return {
      async get() { const v = clone(db._get(parts)); return { val: () => v, exists: () => v != null }; },
      async set(v) { db.writes.push({ op: 'set', path: parts.join('/'), v }); db._set(parts, v); },
      async update(obj) {
        db.writes.push({ op: 'update', path: parts.join('/'), v: obj });
        for (const [k, v] of Object.entries(obj)) db._set([...parts, ...split(k)], v);
      },
      async transaction(fn) {
        const next = fn(clone(db._get(parts)));
        if (next === undefined) return { committed: false, snapshot: { val: () => clone(db._get(parts)) } };
        db._set(parts, next);
        return { committed: true, snapshot: { val: () => clone(next) } };
      },
      child(p) { return db.ref([...parts, ...split(p)].join('/')); }
    };
  }
}

class FakeRazorpay {
  constructor() {
    this.payments = {}; this.n = 0;
    this.orders = { create: async (o) => ({ id: `order_${++this.n}`, ...o }) };
    this.paymentLink = { create: async (o) => ({ id: `plink_${++this.n}`, short_url: `https://rzp.io/i/x${this.n}`, ...o }) };
    const self = this;
    this.payments.fetch = async (id) => { if (!self._p[id]) throw new Error('not found'); return self._p[id]; };
    this._p = {};
  }
  addPayment(p) { this._p[p.id] = { currency: 'INR', ...p }; return this._p[p.id]; }
}

class FakeAuth {
  constructor() { this.deleted = []; }
  async verifyIdToken(t) { if (!t.startsWith('tok_')) throw new Error('bad'); return { uid: t.slice(4) }; }
  async deleteUser(uid) { this.deleted.push(uid); }
  async createCustomToken(uid) { return 'custom_' + uid; }
}

/** A valid student-details form body (what the client sends). */
const GOOD_DETAILS = {
  fullName: 'Riya Sharma', mobile: '9876543210', gender: 'female', studentClass: '12',
  targetExam: 'JEE_MAIN', targetYear: 2027, board: 'CBSE', medium: 'english', category: '', pwd: false,
  state: 'Rajasthan', city: 'Kota', pincode: '324005', school: '', coaching: '',
  parentName: 'Asha Sharma', relation: 'mother', parentMobile: '9123456780', parentEmail: '', confirm: true
};
const { confirm, ...GOOD_DETAILS_SAVED } = GOOD_DETAILS;   // eslint-disable-line no-unused-vars

module.exports = { FakeDb, FakeRazorpay, FakeAuth, GOOD_DETAILS, GOOD_DETAILS_SAVED };
