'use strict';
const test = require('node:test'); const assert = require('node:assert');
const plans = require('../lib/plans');
const cfg = require('../plans.config.json');
test('only monthly, yearly and exam pass can be bought', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  for (const t of ['quarterly', 'half_yearly', 'weekly']) assert.strictEqual(plans.quote(cfg, null, 'pro', t, now).ok, false);
  assert.strictEqual(plans.quote(cfg, null, 'pro', 'monthly', now).ok, true);
  assert.strictEqual(plans.quote(cfg, null, 'pro', 'yearly', now).ok, true);
});
