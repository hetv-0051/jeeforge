/* v7.6: the published site build — vendor files match their pinned hashes, and dist/ holds only public files. */
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..');
test('site build: vendor hashes match, nothing private is published', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/build_site.js')], { stdio: 'pipe' });
  const dist = path.join(ROOT, 'dist');
  for (const p of ['backend', 'tools', 'android', 'netlify', 'audit', 'store-listing', 'firebase.json', 'database.rules.json', 'HANDOFF_v7.5.2.md', 'SECURITY_AND_DEPLOY.md', 'data/pyq/practice_JEE.json'])
    assert.ok(!fs.existsSync(path.join(dist, p)), p + ' must not be published');
  for (const p of ['index.html', 'jf-actions.js', 'sw.js', '_headers', 'data/pyq/practice_MAIN.json', 'data/pyq/practice_ADV.json', '.well-known/assetlinks.json'])
    assert.ok(fs.existsSync(path.join(dist, p)), p + ' must be published');
  assert.match(fs.readFileSync(path.join(dist, '_headers'), 'utf8'), /\/consent\n  Content-Security-Policy: default-src 'self'; script-src 'self' https/);
});
