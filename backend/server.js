'use strict';
/** Production entry point: wires real Firebase + Razorpay into app.js. */
require('dotenv').config();
const Razorpay = require('razorpay');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
const config = require('./plans.config.json');
const { createApp } = require('./app');

const env = process.env;
for (const k of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'FIREBASE_DB_URL', 'FIREBASE_SERVICE_ACCOUNT_JSON']) {
  if (!env[k]) { console.error(`Missing env var ${k}`); process.exit(1); }
}

initializeApp({
  credential: cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)),
  databaseURL: env.FIREBASE_DB_URL
});

const app = createApp({
  db: getDatabase(),
  auth: getAuth(),
  rzp: new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET }),
  config,
  env
});

const port = env.PORT || 3000;
app.listen(port, () => console.log(`JEEForge API on :${port}`));
