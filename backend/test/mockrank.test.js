'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMockRank } = require('../lib/mockrank');
const { createStudentClass } = require('../lib/studentclass');
const { FakeDb } = require('./fakes');
const config = require('../plans.config.json');

test('in-app rank: rank among takers of the same mock, first attempt counts, enrolled base', async () => {
  const db = new FakeDb(); const sc = createStudentClass({ db, config, now: () => 1 });
  for (const u of ['a', 'b', 'c', 'd']) await sc.set(u, '12');
  await sc.set('a', '12');   // same class again: not counted twice
  const m = createMockRank({ db, now: () => 2 });
  assert.equal((await m.submit('a', 'JM_FULL#1', 'x', 300)).status, 400);
  assert.equal((await m.submit('a', 'JM_FULL#1', 500, 300)).status, 400);
  await m.submit('a', 'JM_FULL#1', 120, 300);
  await m.submit('b', 'JM_FULL#1', 200, 300);
  const c = await m.submit('c', 'JM_FULL#1', 150, 300);
  assert.deepEqual([c.rank, c.takers, c.enrolled], [2, 3, 4]);
  const again = await m.submit('c', 'JM_FULL#1', 290, 300);
  assert.equal(again.rank, 2, 'a retake does not change the rank'); assert.equal(again.score, 150);
  assert.equal((await m.submit('d', 'JM_FULL#2', 10, 300)).takers, 1, 'other mock, own list');
});
