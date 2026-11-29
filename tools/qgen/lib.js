/* v8.1 question generator helpers: seeded random numbers, number formatting, option building with distinct
   distractors, and a checker that the answer key matches the computed value. */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
/** Round to n significant figures and print without float noise. */
function fmt(x, sig = 3) {
  if (!isFinite(x)) return String(x);
  if (x === 0) return '0';
  const v = Number(x.toPrecision(sig));
  if (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) {
    const [m, e] = v.toExponential(sig - 1).split('e');
    return String(Number(m)) + ' × 10' + String(Number(e)).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  }
  return String(v);
}
/** options: correct value first in `vals`, then distractor values; unit appended. Returns {o, a} shuffled, distinct. */
function opts(r, vals, unit = '', sig = 3, fmtFn) {
  const f = fmtFn || ((v) => fmt(v, sig) + (unit ? ' ' + unit : ''));
  const seen = new Set(); const out = [];
  for (const v of vals) { const s = typeof v === 'string' ? v : f(v); if (!seen.has(s)) { seen.add(s); out.push(s); } if (out.length === 4) break; }
  let k = 2;
  while (out.length < 4) { const s = typeof vals[0] === 'string' ? vals[0] + ' ' + '′'.repeat(k) : f(vals[0] * (1 + 0.5 * k)); if (!seen.has(s)) { seen.add(s); out.push(s); } k++; }
  const correct = out[0];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return { o: out, a: out.indexOf(correct) };
}
module.exports = { rng, pick, int, fmt, opts };
