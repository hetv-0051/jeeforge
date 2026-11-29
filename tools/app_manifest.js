/* v8.0 Android app: which website files go INSIDE the APK, and the manifest the app uses to update them.
   Everything free is packed in the APK (works offline). Paid / large files stay on the server:
     data/pyq/**  previous-year papers, their 10,000+ images, concept notes, JEE Advanced (edge-gated by plan)
   plus files the app never uses (service worker, Netlify headers, the website plans/payment page).
   The website publishes the same manifest at /app-manifest.json; the app downloads only files whose sha256 changed,
   so fixes reach the app without a Play release (JavaScript in a WebView is allowed by Play policy). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

// Raise when a web build needs Android code newer than an installed app has (the app then waits for a Play update).
const MIN_NATIVE = 6;
const SERVER_ONLY = [/^data\/pyq\//, /^\.well-known\//, /^_headers$/, /^_redirects$/, /^sw\.js$/, /^plans\.html$/, /^app-signin\.(html|js)$/, /^admin\.(html|js)$/, /^app-manifest\.json$/, /^asset-manifest\.json$/];

function walk(dir, base = dir, out = []) {
  for (const f of fs.readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p, base, out);
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}
const appFiles = (dist) => walk(dist).filter((f) => !SERVER_ONLY.some((re) => re.test(f)) && /^[A-Za-z0-9._\/-]+$/.test(f));

function manifest(dist, built) {
  const files = {};
  for (const f of appFiles(dist)) files[f] = crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, f))).digest('hex');
  return { v: 1, built: built || Date.now(), minNative: MIN_NATIVE, files };
}
module.exports = { appFiles, manifest, MIN_NATIVE, SERVER_ONLY };
