'use strict';
// Usage: node scripts/set-role.js <email> partner|none
// partner = team member (tech expert etc.): sees counts only, never student personal data.
require('dotenv').config();
const admin = require('firebase-admin');
const [email, role] = process.argv.slice(2);
if (!email || !['partner', 'none'].includes(role)) { console.error('Usage: node scripts/set-role.js <email> partner|none'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) });
(async () => {
  const user = await admin.auth().getUserByEmail(email);
  const claims = { ...(user.customClaims || {}) };
  if (role === 'none') delete claims.role; else claims.role = role;
  await admin.auth().setCustomUserClaims(user.uid, claims);
  await admin.auth().revokeRefreshTokens(user.uid);
  console.log(`${email}: role = ${role}. They must sign out and in again.`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
