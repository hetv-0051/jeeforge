'use strict';
/**
 * Student details. v8.2.3: before the first purchase only full name + state are asked; the rest is optional (Profile).
 *  users/{uid}/details = { ...fields, savedAt }   (server-written; the student can read it)
 * The client form mirrors FIELDS. Anything not listed here is dropped.
 */

const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Outside India'
];

const ENUMS = {
  gender: ['female', 'male', 'other', 'prefer_not'],
  studentClass: ['11', '12', 'dropper'],
  targetExam: ['JEE_MAIN', 'JEE_ADV', 'NEET'],
  board: ['CBSE', 'ICSE', 'STATE', 'OTHER'],
  medium: ['english', 'hindi', 'other'],
  category: ['', 'GEN', 'EWS', 'OBC_NCL', 'SC', 'ST', 'prefer_not'],
  relation: ['mother', 'father', 'guardian']
};

const NAME = /^[\p{L} .'-]{2,60}$/u;
const MOBILE = /^[6-9]\d{9}$/;          // Indian mobile, 10 digits
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const PIN = /^[1-9]\d{5}$/;

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const digits = (v) => String(v == null ? '' : v).replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');

/** Returns { value } or { errors: {field: message} }.
 *  v8.2.3: only full name and state are required (invoice + GST place of supply). Every other field is optional and
 *  checked only when filled in. The parent's name + mobile are needed only for "Ask a parent to pay" (hasParent). */
function validate(input, nowMs) {
  const b = input || {};
  const e = {};
  const v = {};
  const yearNow = new Date(nowMs + 330 * 60000).getUTCFullYear();

  v.fullName = clean(b.fullName, 60);
  if (!NAME.test(v.fullName)) e.fullName = 'Enter your full name (letters only)';
  v.state = clean(b.state, 60);
  if (!STATES.includes(v.state)) e.state = 'Choose your state';

  v.mobile = digits(b.mobile);
  if (v.mobile && !MOBILE.test(v.mobile)) e.mobile = 'Enter a 10-digit Indian mobile number or leave it empty';
  for (const k of ['gender', 'studentClass', 'targetExam', 'board', 'medium', 'relation']) {
    v[k] = clean(b[k], 20);
    if (v[k] && !ENUMS[k].includes(v[k])) e[k] = 'Choose one';
  }
  v.category = clean(b.category, 20);
  if (!ENUMS.category.includes(v.category)) e.category = 'Choose one';
  v.pwd = b.pwd === true;

  const ty = parseInt(b.targetYear, 10);
  v.targetYear = Number.isFinite(ty) ? ty : null;
  if (v.targetYear != null && !(v.targetYear >= yearNow && v.targetYear <= yearNow + 3)) e.targetYear = 'Choose your exam year';

  v.city = clean(b.city, 60);
  if (v.city && v.city.length < 2) e.city = 'Enter your city or leave it empty';
  v.pincode = digits(b.pincode).slice(0, 6);
  if (v.pincode && v.state !== 'Outside India' && !PIN.test(v.pincode)) e.pincode = 'Enter a 6-digit PIN code or leave it empty';

  v.whatsapp = digits(b.whatsapp);
  if (v.whatsapp && !MOBILE.test(v.whatsapp)) e.whatsapp = 'Enter a 10-digit number or leave it empty';
  v.school = clean(b.school, 100);
  v.coaching = clean(b.coaching, 100);

  v.parentName = clean(b.parentName, 60);
  if (v.parentName && !NAME.test(v.parentName)) e.parentName = "Enter your parent's or guardian's name";
  v.parentMobile = digits(b.parentMobile);
  if (v.parentMobile && !MOBILE.test(v.parentMobile)) e.parentMobile = 'Enter a 10-digit Indian mobile number';
  else if (v.parentMobile && v.parentMobile === v.mobile) e.mobile = 'Enter your own number, not your parent\'s';
  v.parentEmail = clean(b.parentEmail, 120);
  if (v.parentEmail && !EMAIL.test(v.parentEmail)) e.parentEmail = 'Enter a valid email or leave it empty';
  if (v.whatsapp && v.whatsapp === v.parentMobile) e.whatsapp = 'This is your parent\'s number. Enter your own or leave it empty';

  // "Ask a parent to pay": the parent's name and mobile become required.
  if (b.needParent === true) {
    if (!v.parentName) e.parentName = "Enter your parent's or guardian's name";
    if (!v.parentMobile) e.parentMobile = 'Enter a 10-digit Indian mobile number';
  }
  return Object.keys(e).length ? { errors: e } : { value: v };
}
const hasParent = (d) => !!(d && NAME.test(d.parentName || '') && MOBILE.test(d.parentMobile || ''));

function createDetails({ db, now = () => Date.now() }) {
  async function get(uid) {
    return (await db.ref(`users/${uid}/details`).get()).val();
  }
  async function save(uid, input) {
    const r = validate(input, now());
    if (r.errors) return { status: 400, error: 'Please fix the highlighted fields', fields: r.errors };
    const prev = await get(uid);
    const rec = { ...r.value, savedAt: now(), firstSavedAt: (prev && prev.firstSavedAt) || now() };
    await db.ref(`users/${uid}/details`).set(rec);
    return { success: true, details: rec };
  }
  async function isComplete(uid) {
    const d = await get(uid);
    return !!(d && !validate(d, now()).errors);
  }
  async function parentReady(uid) { return hasParent(await get(uid)); }
  return { get, save, isComplete, parentReady };
}

module.exports = { createDetails, validate, hasParent, STATES, ENUMS };
