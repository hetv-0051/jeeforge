'use strict';
/* v7.7 Step-by-step solutions for previous-year questions.
   A solution is written by the AI from the question (text and/or image) WITHOUT being told the answer. It is kept only
   when its final answer matches the official key, then cached at pyqSolutions/{qid} so every later student gets it
   from the database (no AI call, no quota). Supported: single-answer MCQs and numerical answers. */
const ID = /^[A-Za-z0-9_]{1,48}$/;
const VISION_DEFAULT = 'qwen/qwen3.8-27b';   // Groq retired llama-4-scout / llama-3.3 for this key (checked 2026-11-29)

/* Stored keys: MCQ answers are 0-based option indexes (0 = A … 3 = D); numericals are a number (± q.tolerance),
   {min, max} or {any: [[lo, hi], …]}. Returned as option number 1–4, or a list of accepted ranges. */
function officialAnswer(q) {
  const a = q.a, type = String(q.type || 'mcq').toLowerCase();
  if (type === 'mcq') {
    let i = -1;
    if (typeof a === 'number') i = a;
    else if (/^[0-3]$/.test(String(a))) i = Number(a);
    else if (/^[A-D]$/i.test(String(a).trim())) i = 'ABCD'.indexOf(String(a).trim().toUpperCase());
    return i >= 0 && i <= 3 ? { kind: 'mcq', value: i + 1 } : null;
  }
  if (type === 'num') {
    let ranges = null;
    if (typeof a === 'number' || /^[-+]?\d*\.?\d+$/.test(String(a))) { const v = Number(a), t = Number(q.tolerance || 0); ranges = [[v - t, v + t]]; }
    else if (a && typeof a === 'object' && Array.isArray(a.any)) ranges = a.any.map((r) => [Number(r[0]), Number(r[1])]);
    else if (a && typeof a === 'object' && a.min != null) ranges = [[Number(a.min), Number(a.max)]];
    return ranges && ranges.every((r) => r.every(Number.isFinite)) ? { kind: 'num', ranges } : null;
  }
  return null;   // multi-correct and matching lists: not supported yet
}

function parseFinal(text, kind) {
  const m = /FINAL\s*:\s*([^\n]+)/i.exec(String(text || ''));
  if (!m) return null;
  const s = m[1].trim();
  if (kind === 'mcq') {
    const d = /\(?\s*([1-4])\s*\)?/.exec(s) || null;
    if (d) return Number(d[1]);
    const l = /\b([A-D])\b/i.exec(s);
    return l ? 'ABCD'.indexOf(l[1].toUpperCase()) + 1 : null;
  }
  const v = Number((/[-+]?\d*\.?\d+(e[-+]?\d+)?/i.exec(s) || [])[0]);
  return Number.isFinite(v) ? v : null;
}

function matches(off, got) {
  if (got == null) return false;
  if (off.kind === 'mcq') return got === off.value;
  return off.ranges.some(([lo, hi]) => { const e = Math.max(0.01, Math.abs(hi) * 0.005); return got >= lo - e && got <= hi + e; });
}

function createPyqSol({ db, now, fetchImpl, siteUrl, apiKey, model }) {
  const site = String(siteUrl || '').replace(/\/$/, '');
  async function cached(qid) { return (await db.ref(`pyqSolutions/${qid}`).get()).val(); }

  async function loadQuestion(pid, qid, bearer) {
    const h = bearer ? { Authorization: bearer } : {};
    const idx = await (await fetchImpl(site + '/data/pyq/index.json')).json();
    const paper = (idx.papers || []).find((p) => p.id === pid);
    if (!paper || !/^[A-Za-z0-9_/.-]+\.json$/.test(paper.file || '')) return null;
    const r = await fetchImpl(site + '/data/pyq/' + paper.file, { headers: h });
    if (!r.ok) return { status: r.status };
    const data = await r.json();
    const q = (data.questions || []).find((x) => String(x.id) === qid);
    return q ? { q, paper } : null;
  }
  async function imagePart(path, bearer) {
    if (!/^\/data\/pyq\/[A-Za-z0-9_/.-]+\.(webp|png|jpe?g)$/i.test(path)) return null;
    const r = await fetchImpl(site + path, { headers: bearer ? { Authorization: bearer } : {} });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3.5 * 1024 * 1024) return null;
    const type = r.headers.get('content-type') || ('image/' + path.split('.').pop().replace('jpg', 'jpeg'));
    return { type: 'image_url', image_url: { url: 'data:' + type + ';base64,' + buf.toString('base64') } };
  }

  /* → { sol, cached } | { verified:false } | { status, error } */
  async function solve({ pid, qid, bearer, cachedOnly }) {
    pid = String(pid || ''); qid = String(qid || '');
    if (!ID.test(pid) || !ID.test(qid)) return { status: 400, error: 'Bad question id' };
    const hit = await cached(qid);
    if (hit && hit.sol) return { sol: hit.sol, cached: true };
    if (cachedOnly) return { miss: true };
    if (!apiKey) return { status: 503, error: 'AI not configured' };
    const found = await loadQuestion(pid, qid, bearer);
    if (!found) return { status: 404, error: 'Question not found' };
    if (found.status) return { status: found.status === 401 || found.status === 403 ? 403 : 502, error: 'Question not available for your plan' };
    const { q, paper } = found;
    const off = officialAnswer(q);
    if (!off) return { status: 422, error: 'Solutions for this question type are coming later' };
    const parts = [];
    let text = (paper.label || pid) + ', question ' + (q.qno || q.n) + '.\n';
    if (String(q.q || '').trim()) text += 'Question: ' + q.q + '\n';
    if (Array.isArray(q.o) && q.o.length && !q.img) text += q.o.map((o, i) => '(' + (i + 1) + ') ' + o).join('\n') + '\n';
    text += off.kind === 'mcq'
      ? 'Solve it step by step. The options are numbered (1) to (4). End with one line: FINAL: <option number>.'
      : 'Solve it step by step. End with one line: FINAL: <numerical answer>.';
    parts.push({ type: 'text', text });
    for (const f of (Array.isArray(q.fig) ? q.fig : []).slice(0, 3)) { const p = await imagePart(f, bearer); if (p) parts.push(p); }
    if (q.img && parts.length === 1) return { status: 502, error: 'Question image unavailable' };
    const r = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: model || VISION_DEFAULT, max_tokens: 1400, temperature: 0.2,
        messages: [
          { role: 'system', content: 'You are an expert JEE and NEET teacher. Write a clear, correct step-by-step solution in your own words, using short steps and simple language. Use plain text and simple math notation: no LaTeX, no $ signs; write x², √(x+1), (a+b)/(c+d), θ, π, ≤. Do not copy text from coaching material.' },
          { role: 'user', content: parts }
        ]
      })
    });
    if (!r.ok) return { status: 502, error: 'AI provider error', refund: true };
    const j = await r.json();
    const out = String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '');
    const got = parseFinal(out, off.kind);
    if (!matches(off, got)) return { verified: false, refund: true };
    const sol = out.replace(/\n?\s*FINAL\s*:[^\n]*\s*$/i, '').trim().slice(0, 6000);
    await db.ref(`pyqSolutions/${qid}`).set({ sol, pid, ans: off.kind === 'mcq' ? off.value : off.ranges, model: model || VISION_DEFAULT, at: now() });
    return { sol, cached: false };
  }
  return { solve, officialAnswer, parseFinal, matches };
}

module.exports = { createPyqSol, officialAnswer, parseFinal, matches };
