'use strict';
/**
 * Student details collected once before the first purchase.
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

/** Returns { value } or { errors: {field: message} }. */
function validate(input, nowMs) {
  const b = input || {};
  const e = {};
  const v = {};
  const yearNow = new Date(nowMs + 330 * 60000).getUTCFullYear();

  v.fullName = clean(b.fullName, 60);
  if (!NAME.test(v.fullName)) e.fullName = 'Enter your full name (letters only)';

  v.mobile = digits(b.mobile);
  if (!MOBILE.test(v.mobile)) e.mobile = 'Enter a 10-digit Indian mobile number';

  for (const k of ['gender', 'studentClass', 'targetExam', 'board', 'medium', 'relation']) {
    v[k] = clean(b[k], 20);
    if (!ENUMS[k].includes(v[k])) e[k] = 'Choose one';
  }
  v.category = clean(b.category, 20);
  if (!ENUMS.category.includes(v.category)) e.category = 'Choose one';
  v.pwd = b.pwd === true;

  v.targetYear = parseInt(b.targetYear, 10);
  if (!(v.targetYear >= yearNow && v.targetYear <= yearNow + 3)) e.targetYear = 'Choose your exam year';

  v.state = clean(b.state, 60);
  if (!STATES.includes(v.state)) e.state = 'Choose your state';
  v.city = clean(b.city, 60);
  if (v.city.length < 2) e.city = 'Enter your city';
  v.pincode = digits(b.pincode).slice(0, 6);
  if (v.state !== 'Outside India' && !PIN.test(v.pincode)) e.pincode = 'Enter a 6-digit PIN code';

  v.whatsapp = digits(b.whatsapp);                      // optional, if different from mobile
  if (v.whatsapp && !MOBILE.test(v.whatsapp)) e.whatsapp = 'Enter a 10-digit number or leave it empty';
  v.school = clean(b.school, 100);                      // optional
  v.coaching = clean(b.coaching, 100);                  // optional

  v.parentName = clean(b.parentName, 60);
  if (!NAME.test(v.parentName)) e.parentName = "Enter your parent's or guardian's name";
  v.parentMobile = digits(b.parentMobile);
  if (!MOBILE.test(v.parentMobile)) e.parentMobile = 'Enter a 10-digit Indian mobile number';
  else if (v.parentMobile === v.mobile) e.mobile = 'Enter your own number, not your parent\'s';
  v.parentEmail = clean(b.parentEmail, 120);             // optional
  if (v.parentEmail && !EMAIL.test(v.parentEmail)) e.parentEmail = 'Enter a valid email or leave it empty';

  if (v.whatsapp && v.whatsapp === v.parentMobile) e.whatsapp = 'This is your parent\'s number. Enter your own or leave it empty';
  if (b.confirm !== true) e.confirm = 'Please confirm the details are correct';

  return Object.keys(e).length ? { errors: e } : { value: v };
}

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
    return !!(d && !validate({ ...d, confirm: true }, now()).errors);
  }
  return { get, save, isComplete };
}

module.exports = { createDetails, validate, STATES, ENUMS };
