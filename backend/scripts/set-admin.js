'use strict';
// Usage: node scripts/set-admin.js <email> [--revoke]
// Grants/revokes the `admin` custom claim. User must sign out and back in afterwards.
require('dotenv').config();
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');

const [email, flag] = process.argv.slice(2);
if (!email) { console.error('Usage: node scripts/set-admin.js <email> [--revoke]'); process.exit(1); }

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) });

(async () => {
  const user = await getAuth().getUserByEmail(email);
  const grant = flag !== '--revoke';
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: grant });
  await getAuth().revokeRefreshTokens(user.uid); // force fresh token with new claim
  console.log(`${grant ? 'Granted' : 'Revoked'} admin for ${email} (uid ${user.uid})`);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
