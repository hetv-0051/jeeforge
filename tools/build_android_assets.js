/* v8.0: build the website (tools/build_site.js → dist/) and copy its FREE files into the Android app
   (android/project/app/src/main/assets/www) with asset-manifest.json. Gradle runs this before every build;
   run it by hand with: node tools/build_android_assets.js */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { appFiles, manifest } = require('./app_manifest');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'android', 'project', 'app', 'src', 'main', 'assets', 'www');

execFileSync(process.execPath, [path.join(__dirname, 'build_site.js')], { stdio: 'inherit' });
const m = JSON.parse(fs.readFileSync(path.join(DIST, 'app-manifest.json'), 'utf8'));   // same build stamp as the website copy
fs.rmSync(OUT, { recursive: true, force: true });
let bytes = 0;
for (const f of appFiles(DIST)) {
  const dst = path.join(OUT, f);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(DIST, f), dst);
  bytes += fs.statSync(dst).size;
}
if (Object.keys(m.files).sort().join() !== appFiles(DIST).sort().join()) throw new Error('app-manifest.json does not match dist/');
fs.writeFileSync(path.join(OUT, 'asset-manifest.json'), JSON.stringify(m));
if (!m.files['index.html'] || !m.files['jf-native.js']) throw new Error('app files incomplete');
if (Object.keys(m.files).some((f) => f.startsWith('data/pyq/'))) throw new Error('paid files must not be packed in the app');
console.log('android assets:', Object.keys(m.files).length, 'files,', (bytes / 1048576).toFixed(1), 'MB →', path.relative(ROOT, OUT));
