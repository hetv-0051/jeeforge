'use strict';
/** v7.6.1: the same Express API (app.js) running as a Netlify Function at /v1/* — no second hosting service.
 *  Set these in Netlify → Environment variables (scope: Functions), marked secret:
 *    RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, GROQ_API_KEY,
 *    FIREBASE_SERVICE_ACCOUNT_JSON  (or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY if the JSON is too long)
 *  Optional: FIREBASE_DB_URL, AI_MODEL, PUBLIC_SITE_URL, ALLOWED_ORIGINS (default: this site's own URL).
 *  v8.0 Google Play (Android app): PLAY_SERVICE_ACCOUNT_JSON (else the Firebase service account is used; either must be
 *  invited in Play Console → Users and permissions with "View financial data" + "Manage orders"), PLAY_RTDN_TOKEN. */
const serverless = require('serverless-http');
const express = require('express');
const { createApp } = require('./app');
const config = require('./plans.config.json');

const DB_DEFAULT = 'https://jeeforge-v-8bf02-default-rtdb.asia-southeast1.firebasedatabase.app';

function envWithDefaults(env) {
  const site = env.URL || env.PUBLIC_SITE_URL || '';
  return Object.assign({}, env, {
    FIREBASE_DB_URL: env.FIREBASE_DB_URL || DB_DEFAULT,
    PUBLIC_SITE_URL: env.PUBLIC_SITE_URL || site,
    ALLOWED_ORIGINS: env.ALLOWED_ORIGINS || [site, env.DEPLOY_PRIME_URL].filter(Boolean).join(',')
  });
}

function makeHandler(deps) {
  const api = createApp(deps);
  const outer = express();
  outer.set('trust proxy', 1);
  outer.use('/v1', api);
  outer.use('/.netlify/functions/api', api);
  return serverless(outer);
}

// No Razorpay keys yet: the app, sign-in, testers, Play purchases and admin still work; website payments answer 503.
function rzpOff() {
  const { HttpError } = require('./lib/billing');
  const off = () => { throw new HttpError(503, 'Website payments are not set up yet'); };
  return { orders: { create: off, fetch: off }, paymentLink: { create: off }, payments: { fetch: off } };
}

let _handler = null;
function realDeps() {
  const env = envWithDefaults(process.env);
  const missing = [];   // v8.1: Razorpay keys are optional — without them only website payments are off
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON && !(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)) missing.push('FIREBASE_SERVICE_ACCOUNT_JSON');
  if (missing.length) { const e = new Error('Missing env: ' + missing.join(', ')); e.missing = missing; throw e; }
  const { initializeApp, cert, getApps } = require('firebase-admin/app');
  const { getAuth } = require('firebase-admin/auth');
  const { getDatabase } = require('firebase-admin/database');
  const Razorpay = require('razorpay');
  const sa = env.FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : { projectId: 'jeeforge-v-8bf02', clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') };
  const app = getApps()[0] || initializeApp({ credential: cert(sa), databaseURL: env.FIREBASE_DB_URL });
  const { getMessaging } = require('firebase-admin/messaging');
  const { fcmSender } = require('./lib/remind');
  return { push: fcmSender(getMessaging(app)), db: getDatabase(app), auth: getAuth(app), rzp: (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) ? new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET }) : rzpOff(), config, env, serviceAccount: sa };
}

async function handler(event, context) {
  if (!_handler) {
    try { _handler = makeHandler(realDeps()); }
    catch (e) {   // never print values, only which names are missing
      console.error('[api] not configured:', e.missing ? e.missing.join(', ') : e.message);
      return { statusCode: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }, body: JSON.stringify({ error: 'Backend not configured yet' }) };
    }
  }
  return _handler(event, context);
}

/** v7.9 scheduled job (netlify.toml: functions.remind, every 15 minutes): send today's study reminders.
 *  Needs only the Firebase service account (FCM uses the same project). Missing → does nothing. */
async function remindHandler() {
  const env = envWithDefaults(process.env);
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON && !(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)) {
    console.error('[remind] not configured: FIREBASE_SERVICE_ACCOUNT_JSON');
    return { statusCode: 503, body: 'not configured' };
  }
  const { initializeApp, cert, getApps } = require('firebase-admin/app');
  const { getDatabase } = require('firebase-admin/database');
  const { getMessaging } = require('firebase-admin/messaging');
  const { createReminders, fcmSender } = require('./lib/remind');
  const sa = env.FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : { projectId: 'jeeforge-v-8bf02', clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') };
  const app = getApps()[0] || initializeApp({ credential: cert(sa), databaseURL: env.FIREBASE_DB_URL });
  const r = await createReminders({ db: getDatabase(app), send: fcmSender(getMessaging(app)), siteUrl: env.PUBLIC_SITE_URL }).run();
  console.log('[remind]', JSON.stringify(r));
  return { statusCode: 200, body: JSON.stringify(r) };
}

/** v8.1 scheduled: weekly parent report on WhatsApp (Sunday 19:00 IST = 13:30 UTC, netlify.toml). Off without WA_* keys. */
async function parentWaHandler() {
  const env = envWithDefaults(process.env);
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON && !(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)) { console.error('[wa] not configured: FIREBASE_SERVICE_ACCOUNT_JSON'); return { statusCode: 503, body: 'not configured' }; }
  const { initializeApp, cert, getApps } = require('firebase-admin/app');
  const { getDatabase } = require('firebase-admin/database');
  const { createWhatsApp } = require('./lib/whatsapp');
  const config = require('./plans.config.json');
  const sa = env.FIREBASE_SERVICE_ACCOUNT_JSON ? JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON)
    : { projectId: 'jeeforge-v-8bf02', clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') };
  const app = getApps()[0] || initializeApp({ credential: cert(sa), databaseURL: env.FIREBASE_DB_URL });
  const r = await createWhatsApp({ db: getDatabase(app), config, env, publicSiteUrl: env.PUBLIC_SITE_URL }).weekly({ max: Number(env.WA_MAX_PER_RUN || 1000) });
  console.log('[wa]', JSON.stringify(r));
  return { statusCode: 200, body: JSON.stringify(r) };
}

module.exports = { handler, makeHandler, envWithDefaults, remindHandler, parentWaHandler };
