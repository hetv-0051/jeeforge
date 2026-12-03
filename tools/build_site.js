/* v7.6 Netlify build: copies ONLY the public site into dist/ (allowlist), and writes dist/_headers so every page gets
   the same strict CSP as "/" in netlify.toml. Run locally: node tools/build_site.js  (Netlify runs it on every deploy). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist');
const PAGES = ['index', 'home', 'plans', 'refund', 'contact', 'consent', 'delete-account', 'privacy', 'terms', 'offline', 'app-signin', 'admin'];
const FILES = [...PAGES.map((p) => p + '.html'), 'styles.css', 'site.css', 'site.js', 'www.css', 'www.js', 'www-theme.js', 'manifest.json', 'plans.json', 'sw.js',
  'jf-actions.js', 'bank-loader.js', 'app.js', 'jf-exam.js', 'jf-ui.js', 'jf-store.js', 'jf-access.js', 'jf-xp.js', 'jf-features.js', 'jf-lakshya.js', 'jf-docnotes.js', 'jf-notes-physics.js', 'jf-notes-chemistry.js', 'jf-notes-mathematics.js', 'jf-notes-biology.js', 'jf-start.js', 'jf-remind.js', 'jf-motion.js', 'jf-native.js', 'jf-syllabus.js', 'jf-class.js', 'consent.js', 'app-signin.js', 'admin.js',
  'questions.js', 'questions-jee.js', 'questions-neet.js'];
const DIRS = ['data', 'img', 'icons', 'vendor', '.well-known'];
const NEVER = /(^|\/)(backend|tools|android|audit|store-listing|netlify|node_modules|\.git)(\/|$)|\.(md|py|jks|keystore|env|pem|aab|apk)$|(^|\/)(firebase\.json|database\.rules\.json|PATCH_FILES.*)$/i;

// Vendored libraries are pinned by sha256 (tools/vendor-hashes.json). A changed or extra file stops the build.
const crypto = require('crypto');
function vendorHashes() {
  const out = {};
  (function walk(d) { for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) { const q = path.join(d, f); if (fs.statSync(path.join(ROOT, q)).isDirectory()) walk(q); else out[q.split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, q))).digest('hex'); } })('vendor');
  return out;
}
const HASHFILE = path.join(ROOT, 'tools', 'vendor-hashes.json');
if (process.argv.includes('--write-vendor-hashes')) {
  const old = JSON.parse(fs.readFileSync(HASHFILE, 'utf8'));
  fs.writeFileSync(HASHFILE, JSON.stringify({ _note: old._note, files: vendorHashes() }, null, 1) + '\n'); console.log('vendor hashes written'); process.exit(0);
}
{
  const want = JSON.parse(fs.readFileSync(HASHFILE, 'utf8')).files, have = vendorHashes();
  const bad = [...new Set([...Object.keys(want), ...Object.keys(have)])].filter((k) => want[k] !== have[k]);
  if (bad.length) throw new Error('vendor files differ from tools/vendor-hashes.json: ' + bad.join(', '));
  if (process.argv.includes('--check-vendor')) { console.log('vendor OK', Object.keys(have).length); process.exit(0); }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
let n = 0;
function copy(rel) {
  const src = path.join(ROOT, rel), dst = path.join(OUT, rel);
  if (NEVER.test(rel)) throw new Error('refusing to publish ' + rel);
  const st = fs.statSync(src);
  if (st.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); for (const c of fs.readdirSync(src)) copy(path.join(rel, c)); return; }
  fs.copyFileSync(src, dst); n++;
}
for (const f of FILES) { if (!fs.existsSync(path.join(ROOT, f))) throw new Error('missing ' + f); copy(f); }
for (const d of DIRS) copy(d);
if (fs.existsSync(path.join(OUT, 'data/pyq/practice_JEE.json'))) throw new Error('practice_JEE.json must not be published (ungated Advanced PYQs)');

// Same page headers as "/" in netlify.toml, for every page (with and without .html — Netlify pretty URLs).
const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
const csp = (/Content-Security-Policy\s*=\s*"([^"]+)"/.exec(toml) || [])[1];
const coop = (/Cross-Origin-Opener-Policy\s*=\s*"([^"]+)"/.exec(toml) || [])[1];
if (!csp || /script-src[^;]*'unsafe-inline'/.test(csp)) throw new Error('netlify.toml CSP missing or allows inline scripts');
let headers = '';
for (const p of PAGES) for (const u of ['/' + p + '.html', p === 'index' ? null : '/' + p].filter(Boolean))
  headers += u + '\n  Content-Security-Policy: ' + csp + '\n  Cross-Origin-Opener-Policy: ' + coop + '\n';
fs.writeFileSync(path.join(OUT, '_headers'), headers);

// The <meta> CSP in index.html must not be looser than the header (it also applies when the page comes from the service worker cache).
const meta = (/http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')) || [])[1] || '';
if (/script-src[^;]*'unsafe-inline'/.test(meta)) throw new Error('index.html meta CSP allows inline scripts');
// v8.0: the Android app's update manifest (tools/app_manifest.js): sha256 of every free file the app packs.
const { manifest } = require('./app_manifest');
fs.writeFileSync(path.join(OUT, 'app-manifest.json'), JSON.stringify(manifest(OUT)));
console.log('dist/ ready:', n, 'files');
