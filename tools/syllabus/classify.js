/* v8.1 classify a question into (official chapter id, topic) with tools/syllabus/taxonomy.js. Deterministic; no AI.
   chapter score = 3 if the old chapter name matches the chapter's alias + number of topic keywords found in the text;
   topic = the chapter's topic with most keywords found (first topic when none: counted as "fallback" for review). */
const TAX = require('./taxonomy');
function splitTop(re) {   // split "a|b(c|d)|e" on top-level | only
  const out = []; let depth = 0, cur = '', esc = false;
  for (const ch of re) {
    if (esc) { cur += ch; esc = false; continue; }
    if (ch === '\\') { cur += ch; esc = true; continue; }
    if (ch === '(') depth++; if (ch === ')') depth--;
    if (ch === '|' && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  // keyword must start a word ("static" must not match "electrostatic"); symbols/greek allowed anywhere
  return out.map((p) => new RegExp(/^[a-z0-9]/.test(p) ? '(?:^|[^a-z0-9])(?:' + p + ')' : p));
}
const compiled = {};
function chaptersOf(subj) {
  if (compiled[subj]) return compiled[subj];
  const list = [...(TAX[subj] || []).map((c) => ({ ...c, retired: false })), ...((TAX.retired[subj]) || []).map((c) => ({ ...c, ex: [], retired: true }))];
  compiled[subj] = list.map((c) => ({ ...c, topicsC: c.topics.map(([name, kw, ex]) => ({ name, ex: ex || c.ex, kws: splitTop(kw) })) }));
  return compiled[subj];
}
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ');
function classify(q) {
  const subj = q.s, chs = chaptersOf(subj);
  if (!chs.length) return null;
  // Weighted: the old chapter name (often really a topic name) counts most, then the question, then the solution.
  const raw = norm(q.ch), tq = norm([q.q, Array.isArray(q.o) ? q.o.join(' ') : ''].join(' ')), ts = norm([q.con, q.sol].join(' '));
  let best = null;
  for (const c of chs) {
    const alias = c.alias.test(raw) ? 10 : 0;   // the old chapter name wins unless several chapters match it
    // When the old name IS this chapter's name ("Periodic Table and Periodicity"), it says nothing about the topic:
    // only the question decides the topic. When it is a topic-like name ("Arrhenius Equation – …") it counts 3×.
    const rawW = alias ? 0 : 3;
    let kwScore = 0;
    const tScores = c.topicsC.map((t) => {
      let n = 0;
      for (const r of t.kws) n += (rawW && r.test(raw) ? rawW : 0) + (r.test(tq) ? 1 : 0) + (r.test(ts) ? 0.5 : 0);
      kwScore += n;
      return n;
    });
    const score = alias + Math.min(kwScore, 8);   // cap: many weak hits in a long solution must not beat the chapter name
    if (!best || score > best.score) best = { c, score, alias, tScores };
  }
  if (!best || best.score === 0) return { chapter: null, topic: null, fallback: true, retired: false };
  let tIdx = best.tScores.reduce((bi, v, i, a) => (v > a[bi] ? i : bi), 0);
  // The old chapter name was wrong or too broad and none of its topics fit: take the best topic anywhere in the subject
  // if the question text itself names it clearly (≥ 2 points). E.g. a DNA replication question filed under "Genetics".
  if (best.tScores[tIdx] === 0) {
    let alt = null;
    for (const c of chs) c.topicsC.forEach((t, i) => {
      let n = 0; for (const r of t.kws) n += (!best.alias && r.test(raw) ? 3 : 0) + (r.test(tq) ? 1 : 0) + (r.test(ts) ? 0.5 : 0);
      if (n >= 2 && (!alt || n > alt.n)) alt = { c, i, n };
    });
    if (alt) { const sc = alt.c.topicsC.map((t, i) => (i === alt.i ? alt.n : 0)); best = { c: alt.c, score: alt.n, alias: 0, tScores: sc }; tIdx = alt.i; }
  }
  return { chapter: best.c.id, chapterName: best.c.name, topic: best.c.topicsC[tIdx].name, topicEx: best.c.topicsC[tIdx].ex,
    chapterEx: best.c.ex, fallback: best.tScores[tIdx] === 0, retired: best.c.retired, viaAlias: !!best.alias };
}
module.exports = { classify, chaptersOf, TAX };
