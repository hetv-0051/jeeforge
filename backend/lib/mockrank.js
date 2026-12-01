'use strict';
/**
 * v8.3 In-app rank: a student's rank among JEEForge students who took the same mock (first attempt counts), plus how
 * many students use JEEForge. Labelled "in-app rank", never a national rank.
 *   mockScores/{sha(testKey)}/{uid} = { s, m, at }   (server only)
 *   stats/enrolled = number of students who finished onboarding (users/{uid}/cls created; server only)
 */
const crypto = require('crypto');
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex').slice(0, 40);

function createMockRank({ db, now = () => Date.now() }) {
  async function submit(uid, key, score, max) {
    key = String(key || '');
    score = Number(score); max = Number(max);
    if (!/^[A-Za-z0-9_#.:%-]{3,120}$/.test(key) || !Number.isFinite(score) || !(max > 0 && max <= 1000) || Math.abs(score) > max) {
      return { status: 400, error: 'Bad mock result' };
    }
    const ref = db.ref(`mockScores/${sha(key)}`);
    await ref.child(uid).transaction((cur) => (cur ? undefined : { s: score, m: max, at: now() }));   // first attempt only
    const all = (await ref.get()).val() || {};
    const mine = all[uid] ? all[uid].s : score;
    const scores = Object.values(all).map((x) => x && x.s).filter((x) => typeof x === 'number');
    const rank = 1 + scores.filter((x) => x > mine).length;
    const enrolled = Math.max((await db.ref('stats/enrolled').get()).val() || 0, scores.length);
    return { rank, takers: scores.length, enrolled, score: mine, firstAttempt: !!all[uid] && all[uid].s === score };
  }
  return { submit };
}

module.exports = { createMockRank };
