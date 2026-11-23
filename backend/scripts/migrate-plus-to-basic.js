'use strict';
// One-off: rename plan id "plus" → "basic" in users/{uid}/plan and orders/{id}.
// Usage: node scripts/migrate-plus-to-basic.js [--dry-run]
require('dotenv').config();

async function migrate(db, { dryRun = false, log = console } = {}) {
  const updates = {};
  const users = (await db.ref('users').get()).val() || {};
  for (const [uid, u] of Object.entries(users)) {
    if (u && u.plan && u.plan.plan === 'plus') updates[`users/${uid}/plan/plan`] = 'basic';
  }
  const orders = (await db.ref('orders').get()).val() || {};
  for (const [id, o] of Object.entries(orders)) {
    if (o && o.planId === 'plus') updates[`orders/${id}/planId`] = 'basic';
  }
  log.log(`${Object.keys(updates).length} field(s) to update`);
  if (!dryRun && Object.keys(updates).length) await db.ref().update(updates);
  return updates;
}

if (require.main === module) {
  const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
  initializeApp({
    credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),
    databaseURL: process.env.FIREBASE_DB_URL
  });
  migrate(getDatabase(), { dryRun: process.argv.includes('--dry-run') })
    .then(() => process.exit(0))
    .catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { migrate };
