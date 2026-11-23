'use strict';
// Usage: node scripts/set-role.js <email> partner|none
// partner = team member (tech expert etc.): sees counts only, never student personal data.
require('dotenv').config();
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
const [email, role] = process.argv.slice(2);
if (!email || !['partner', 'none'].includes(role)) { console.error('Usage: node scripts/set-role.js <email> partner|none'); process.exit(1); }
initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) });
(async () => {
  const user = await getAuth().getUserByEmail(email);
  const claims = { ...(user.customClaims || {}) };
  if (role === 'none') delete claims.role; else claims.role = role;
  await getAuth().setCustomUserClaims(user.uid, claims);
  await getAuth().revokeRefreshTokens(user.uid);
  console.log(`${email}: role = ${role}. They must sign out and in again.`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
