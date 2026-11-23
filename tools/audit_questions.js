#!/usr/bin/env node
'use strict';
/**
 * Question-bank audit. Usage: node tools/audit_questions.js [index.html] [outDir]
 * Writes: audit_summary.csv, audit_issues.csv, audit_chapters.csv
 * Needs: npm i acorn (in tools/ or globally)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const acorn = require('acorn');

const file = process.argv[2] || path.join(__dirname, '..', 'index.html');
const outDir = process.argv[3] || path.join(__dirname, '..', 'audit');
const html = fs.readFileSync(file, 'utf8');
const s = html.indexOf('<script>\n', html.indexOf('</style>')) + 9;
const js = html.slice(s, html.indexOf('</script>', s));
const decl = acorn.parse(js, { ecmaVersion: 2022 }).body.find(
  (n) => n.type === 'VariableDeclaration' && n.declarations.some((d) => d.id.name === 'Q'));
const init = decl.declarations.find((d) => d.id.name === 'Q').init;
const Q = vm.runInNewContext('(' + js.slice(init.start, init.end) + ')', {}, { timeout: 10000 });

const csv = (rows) => rows.map((r) => r.map((v) => {
  const t = String(v == null ? '' : v);
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}).join(',')).join('\n') + '\n';

const pos = [0, 0, 0, 0]; const bySubj = {}; const issues = []; const chapters = {};
const norm = (t) => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
const seenText = new Map();
for (const q of Q) {
  if (Number.isInteger(q.a) && q.a >= 0 && q.a < 4) pos[q.a]++;
  bySubj[q.s] = (bySubj[q.s] || 0) + 1;
  const ck = q.s + '|' + q.ch; chapters[ck] = (chapters[ck] || 0) + 1;
  const key = norm(q.q);
  if (seenText.has(key)) issues.push([q.id, q.s, q.ch, 'duplicate_question', 'same text as ' + seenText.get(key)]);
  else seenText.set(key, q.id);
  if (!Array.isArray(q.o) || q.o.length !== 4) issues.push([q.id, q.s, q.ch, 'option_count', (q.o || []).length]);
  else if (new Set(q.o.map(norm)).size !== q.o.length) issues.push([q.id, q.s, q.ch, 'duplicate_options', q.o.join(' | ')]);
  if (!q.sol || String(q.sol).trim().length < 25) issues.push([q.id, q.s, q.ch, 'short_solution', q.sol || '']);
  if (!Number.isInteger(q.a) || q.a < 0 || q.a > 3) issues.push([q.id, q.s, q.ch, 'bad_answer_index', q.a]);
}
for (const [k, n] of Object.entries(chapters)) if (n < 5) {
  const [s2, ch] = k.split('|'); issues.push(['', s2, ch, 'small_chapter', n + ' question(s)']);
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'audit_summary.csv'), csv([
  ['metric', 'value'],
  ['total_questions', Q.length],
  ...Object.entries(bySubj).map(([k, v]) => ['subject_' + k, v]),
  ...pos.map((n, i) => ['answer_' + 'ABCD'[i], n + ' (' + (100 * n / Q.length).toFixed(1) + '%)']),
  ['chapter_labels', Object.keys(chapters).length],
  ['chapters_under_5', Object.values(chapters).filter((n) => n < 5).length],
  ...['duplicate_question', 'duplicate_options', 'short_solution', 'bad_answer_index', 'option_count']
    .map((t) => [t, issues.filter((i) => i[3] === t).length])
]));
fs.writeFileSync(path.join(outDir, 'audit_issues.csv'), csv([['id', 'subject', 'chapter', 'issue', 'detail'], ...issues]));
fs.writeFileSync(path.join(outDir, 'audit_chapters.csv'), csv([['subject', 'chapter', 'count'],
  ...Object.entries(chapters).sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) => [...k.split('|'), n])]));
console.log(fs.readFileSync(path.join(outDir, 'audit_summary.csv'), 'utf8'));
