'use strict';
// Usage: node scripts/grant-plan.js <email> <free|basic|pro|max> [days=365]
// Gives an account a plan for N days (owner/tester access). Written server-side, the same way a payment is.
require('dotenv').config();
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');

const [email, plan, daysArg] = process.argv.slice(2);
const days = Number(daysArg || 365);
if (!email || !['free', 'basic', 'pro', 'max'].includes(plan) || !(days >= 1 && days <= 3660)) {
  console.error('Usage: node scripts/grant-plan.js <email> <free|basic|pro|max> [days=365]'); process.exit(1);
}
const sa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : { projectId: process.env.FIREBASE_PROJECT_ID || 'jeeforge-v-8bf02', clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') };
initializeApp({ credential: cert(sa), databaseURL: process.env.FIREBASE_DB_URL || 'https://jeeforge-v-8bf02-default-rtdb.asia-southeast1.firebasedatabase.app' });

(async () => {
  const user = await getAuth().getUserByEmail(email);
  const t = Date.now();
  const record = plan === 'free' ? { plan: 'free', planExpiresAt: 0, revokedAt: t }
    : { plan, term: 'grant', planActivatedAt: t, planExpiresAt: t + days * 86400000, amountPaid: 0, grantedBy: 'script' };
  await getDatabase().ref(`users/${user.uid}/plan`).set(record);
  console.log(`${email}: ${plan}${plan === 'free' ? '' : ' until ' + new Date(record.planExpiresAt).toDateString()}`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
