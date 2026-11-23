const test = require('node:test');
const assert = require('node:assert');
const { scrubLog } = require('../app');
test('v7.6: logs never keep tokens, emails, phone numbers or long ids', () => {
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1MSIsImVtYWlsIjoiYUBiLmMifQ.c2lnbmF0dXJlLXBhcnQ';
  const out = scrubLog(`FB GET 401 https://db.app/users/x.json?auth=${jwt}&x=1 for student.name+1@gmail.com tel +91 98765 43210 uid AbCdEfGhIjKlMnOpQrStUvWxYz012345 answer`);
  assert.ok(!out.includes('eyJ'), out);
  assert.ok(!/gmail|student\.name/.test(out), out);
  assert.ok(!/98765/.test(out), out);
  assert.ok(!out.includes('AbCdEfGhIjKlMnOpQrStUvWxYz012345'), out);
  assert.match(out, /FB GET 401/);
  // client copy is identical
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../app.js'), 'utf8');
  const fn = /function jfScrubLog\(v\) \{[\s\S]*?\n\}/.exec(src)[0];
  const jfScrubLog = new Function(fn + '; return jfScrubLog;')();
  assert.strictEqual(jfScrubLog(out), scrubLog(out));
  assert.strictEqual(jfScrubLog('a@b.co eyJabcdefghij.klmnopqrst.uv'), scrubLog('a@b.co eyJabcdefghij.klmnopqrst.uv'));
});
