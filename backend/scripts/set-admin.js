'use strict';
// Usage: node scripts/set-admin.js <email> [--revoke]
// Grants/revokes the `admin` custom claim. User must sign out and back in afterwards.
require('dotenv').config();
const admin = require('firebase-admin');

const [email, flag] = process.argv.slice(2);
if (!email) { console.error('Usage: node scripts/set-admin.js <email> [--revoke]'); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) });

(async () => {
  const user = await admin.auth().getUserByEmail(email);
  const grant = flag !== '--revoke';
  await admin.auth().setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: grant });
  await admin.auth().revokeRefreshTokens(user.uid); // force fresh token with new claim
  console.log(`${grant ? 'Granted' : 'Revoked'} admin for ${email} (uid ${user.uid})`);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
