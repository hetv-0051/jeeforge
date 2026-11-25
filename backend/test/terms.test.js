'use strict';
const test = require('node:test'); const assert = require('node:assert');
const plans = require('../lib/plans');
const cfg = require('../plans.config.json');
test('v7.9: only monthly and the two exam passes can be bought', () => {
  const now = Date.parse('2026-12-01T00:00:00Z');
  for (const t of ['quarterly', 'half_yearly', 'weekly', 'yearly']) assert.strictEqual(plans.quote(cfg, null, 'pro', t, now).ok, false);
  for (const t of ['monthly', 'exam_pass', 'exam_pass_next']) assert.strictEqual(plans.quote(cfg, null, 'pro', t, now).ok, true, t);
});
