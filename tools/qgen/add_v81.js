/* v8.1 Adds JEEForge original questions (src:"jf") for topics that had none, into questions*.js.
   - numerical topics: tools/qgen/v81_numeric.js (answer computed: rv:"calc"), 20 distinct questions per topic
   - conceptual topics: tools/qgen/concept/*.js (AI-drafted, self-checked: rv:"ai"; listed for a teacher check)
   Ids 30001+ in a fixed order, so re-running gives the same ids. Existing ids 30001–39999 with src "jf" are replaced.
   Then run: node tools/syllabus_tag.js && node tools/syllabus_coverage.js
   Run: node tools/qgen/add_v81.js */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const { rng } = require('./lib');
const { G } = require('./v81_numeric');
const TAX = require('../syllabus/taxonomy');
const concept = Object.assign({}, ...['physics', 'chemistry', 'chemistry2', 'biology'].map((f) => require('./concept/' + f)));
const SUBJ = { p: 'physics', c: 'chemistry', m: 'mathematics', b: 'biology' };
const D = { e: 'easy', m: 'medium', h: 'hard' };
const chapter = (id) => { for (const s of Object.keys(SUBJ).map((k) => SUBJ[k])) { const c = (TAX[s] || []).find((x) => x.id === id); if (c) return { s, c }; } throw new Error('no chapter ' + id); };
const out = []; let id = 30001;
const add = (key, q) => {
  const [cid, topic] = key.split('|'); const { s, c } = chapter(cid);
  if (!c.topics.some((t) => t[0] === topic)) throw new Error('no topic ' + key);
  if (!(q.o.length === 4 && q.a >= 0 && q.a < 4 && new Set(q.o).size === 4)) throw new Error('bad options ' + key + ' ' + q.q);
  out.push({ id: id++, s, ch: c.name, c: cid, t: topic, d: q.d, q: q.q, o: q.o, a: q.a, sol: q.sol, con: q.con || '', src: 'jf', rv: q.rv });
};
for (const key of Object.keys(G).sort()) {
  const r = rng(key.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)); const seen = new Set(); let i = 0, n = 0;
  while (n < 20 && i < 400) { const q = G[key](r, i++); if (seen.has(q.q)) continue; seen.add(q.q); add(key, { ...q, rv: 'calc' }); n++; }
  if (n < 20) throw new Error('only ' + n + ' distinct questions for ' + key);
}
for (const key of Object.keys(concept).sort()) {
  const list = concept[key]; if (list.length < 20) throw new Error('need 20 for ' + key);
  const r = rng(key.length * 7919 + 13);
  for (const [q, right, wrong, sol, d] of list) {
    const o = [right, ...wrong];
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    add(key, { q: q.replace(/\s*$/, '').replace(/([^?:.])$/, '$1:'), o, a: o.indexOf(right), sol: sol, con: '', d: D[d] || 'medium', rv: 'ai' });
  }
}
// ── Part 2 (owner: "appropriate numbers"): extra questions up to tools/qgen/targets.js, ids after part 1 ──
const TARGET = require('./targets');
const { G2 } = require('./v81_numeric_more');
const more = Object.assign({}, require('./concept/more_pc'), require('./concept/more_bio'));
const firstPartIds = id - 1;
for (const key of Object.keys(G).sort()) {
  const need = (TARGET[key] || 20) - 20; if (need <= 0) continue;
  const seen = new Set(out.filter((q) => q.c + '|' + q.t === key).map((q) => q.q));
  // continue part 1's generator stream (same seed, after its first questions) and mix in the new templates
  const r1 = rng(key.split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7));
  for (let i = 0, n = 0; n < 20 && i < 400; i++) { const q = G[key](r1, i); if (!seen.has(q.q)) { seen.add(q.q); n++; } }   // replay part 1
  const r2 = rng(key.length * 104729 + 3); let i1 = 400, i2 = 0, n = 0, tries = 0;
  while (n < need && tries < 2000) {
    tries++;
    const q = (G2[key] && tries % 3 !== 0) ? G2[key](r2, i2++) : G[key](r1, i1++);
    if (seen.has(q.q)) continue; seen.add(q.q); add(key, { ...q, rv: 'calc' }); n++;
  }
  if (n < need) throw new Error('only ' + n + ' extra distinct questions for ' + key);
}
for (const key of Object.keys(concept).sort()) {
  const need = (TARGET[key] || 20) - 20; if (need <= 0) continue;
  const list = more[key] || [];
  if (list.length !== need) throw new Error(key + ': need ' + need + ' more, have ' + list.length);
  const firstQs = new Set(concept[key].map((x) => x[0]));
  const r = rng(key.length * 7919 + 101);
  for (const [q, right, wrong, sol, d] of list) {
    if (firstQs.has(q)) throw new Error('repeat question in ' + key + ': ' + q);
    const o = [right, ...wrong];
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    add(key, { q: q.replace(/\s*$/, '').replace(/([^?:.])$/, '$1:'), o, a: o.indexOf(right), sol, con: '', d: D[d] || 'medium', rv: 'ai' });
  }
}
for (const k of Object.keys(TARGET)) { const n = out.filter((q) => q.c + '|' + q.t === k).length; if (n !== TARGET[k]) throw new Error(k + ' has ' + n + ', target ' + TARGET[k]); }

// merge into the bank
const files = ['questions.js', 'questions-jee.js', 'questions-neet.js'].map((f) => path.join(ROOT, f));
const Q = new Function('window', files.map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/^const Q\s*=/m, 'var Q =') + '\n;return Q;')({});
const keep = Q.filter((q) => !(q.id >= 30001 && q.id <= 39999 && q.src === 'jf'));
const clash = keep.filter((q) => q.id >= 30001 && q.id <= 39999);
if (clash.length) throw new Error('ids 30001+ already used by non-jf questions: ' + clash.map((q) => q.id).join(','));
const all = keep.concat(out);
const ORDER = ['id', 's', 'ch', 'c', 't'];
const lit = (q) => { const ks = [...ORDER.filter((k) => k in q && q[k] !== undefined), ...Object.keys(q).filter((k) => !ORDER.includes(k) && q[k] !== undefined)]; return '{' + ks.map((k) => k + ':' + JSON.stringify(q[k])).join(',') + '}'; };
const by = (subs) => all.filter((q) => subs.includes(q.s));
const common = by(['physics', 'chemistry']), jee = by(['mathematics']), neet = by(['biology']);
const hdr = (t) => '/* JEEForge question bank — ' + t + '. Generated by tools/bank_split.js; c/t by tools/syllabus_tag.js; ids 30001+ (src "jf") by tools/qgen/add_v81.js */\n';
fs.writeFileSync(files[0], hdr('shared part: Physics + Chemistry (JEE and NEET)') + 'window.JF_BANKS = window.JF_BANKS || {}; window.JF_BANKS.COMMON = ' + common.length + ';\nwindow.JF_BANK_SIZES = { COMMON: ' + common.length + ', JEE: ' + jee.length + ', NEET: ' + neet.length + ' };\nconst Q = [\n' + common.map(lit).join(',\n') + '\n];\n');
fs.writeFileSync(files[1], hdr('JEE only: Mathematics') + 'Q.push(\n' + jee.map(lit).join(',\n') + '\n);\nwindow.JF_BANKS.JEE = ' + jee.length + ';\n');
fs.writeFileSync(files[2], hdr('NEET only: Biology') + 'Q.push(\n' + neet.map(lit).join(',\n') + '\n);\nwindow.JF_BANKS.NEET = ' + neet.length + ';\n');
// review list for a teacher
let md = '# New JEEForge questions (v8.1)\n\n' + out.length + ' questions for the ' + Object.keys(TARGET).length + ' topics that had none (see `audit/syllabus_coverage.md`). Ids ' + out[0].id + '–' + out[out.length - 1].id + ' (part 1: 30001–' + firstPartIds + ', 20 per topic; part 2: up to the target per topic in `tools/qgen/targets.js`), `src:"jf"`.\n\n' +
  '- `rv:"calc"` (' + out.filter((q) => q.rv === 'calc').length + '): numerical, generated by `tools/qgen/v81_numeric.js`; the key is computed from the same formula as the solution.\n' +
  '- `rv:"ai"` (' + out.filter((q) => q.rv === 'ai').length + '): conceptual, AI-drafted from the NCERT/official syllabus wording and self-checked. **Please have a teacher spot-check these** (students can also use "Report a question").\n\n';
let cur = '';
for (const q of out) {
  const k = q.s + ' · ' + q.ch + ' · ' + q.t;
  if (k !== cur) { md += '\n## ' + k + (q.rv === 'calc' ? ' (computed)' : '') + '\n\n'; cur = k; }
  md += '- **' + q.id + '** ' + q.q.replace(/\|/g, '/') + ' → **' + q.o[q.a] + '**' + (q.rv === 'ai' ? ' · _' + q.sol.replace(/\|/g, '/') + '_' : '') + '\n';
}
fs.writeFileSync(path.join(ROOT, 'audit', 'new_questions_v81.md'), md);
console.log(JSON.stringify({ added: out.length, calc: out.filter((q) => q.rv === 'calc').length, ai: out.filter((q) => q.rv === 'ai').length, bank: all.length }));
