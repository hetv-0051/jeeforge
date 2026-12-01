'use strict';
// Usage: node scripts/make-test-accounts.js <your email> [--reset-passwords | --delete]
// Creates 5 test accounts (Free, Plus, Pro, Plus + Parent add-on, Pro trial) as you+jf-<kind>@<your domain>.
// Passwords are printed ONCE to this terminal; save them in your password manager. Nothing is written to git.
// Then add the same emails as Play licence testers (Play Console → Settings → License testing) to test Play billing.
require('dotenv').config();
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
const { makeTestAccounts, deleteTestAccounts } = require('../lib/testaccounts');

const [base, flag] = process.argv.slice(2);
if (!base || (flag && !['--reset-passwords', '--delete'].includes(flag))) { console.error('Usage: node scripts/make-test-accounts.js <your email> [--reset-passwords | --delete]'); process.exit(1); }
const sa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
  : { projectId: process.env.FIREBASE_PROJECT_ID || 'jeeforge-v-8bf02', clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') };
initializeApp({ credential: cert(sa), databaseURL: process.env.FIREBASE_DB_URL || 'https://jeeforge-v-8bf02-default-rtdb.asia-southeast1.firebasedatabase.app' });

(async () => {
  if (flag === '--delete') { console.log('Deleted:', (await deleteTestAccounts({ auth: getAuth(), db: getDatabase(), base })).join(', ') || 'none'); process.exit(0); }
  const list = await makeTestAccounts({ auth: getAuth(), db: getDatabase(), base, resetPasswords: flag === '--reset-passwords' });
  console.log('\nJEEForge test accounts (save the passwords now; they are not shown again):\n');
  for (const a of list) console.log(`  ${a.kind.padEnd(7)} ${a.email.padEnd(40)} ${a.password ? 'password: ' + a.password : '(existing account, password unchanged; use --reset-passwords)'}`);
  console.log('\nPlans: free · plus (1 year) · pro (1 year) · dropper = Pro for Class 11 + 12 (1 year) · trial = Pro for 2 days.');
  console.log('Add these emails as Play licence testers to test Google Play purchases.');
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
