/* v7.6: moved out of consent.html (CSP without unsafe-inline). */
var API = document.querySelector('meta[name="jf-api"]').content.replace(/\/$/, '');
var token = (location.hash.match(/t=([0-9a-f]{48})/) || [])[1];
if (!token) { document.getElementById('m').textContent = 'This link is incomplete. Ask your child to send it again.'; }
document.getElementById('f').addEventListener('submit', function (e) {
  e.preventDefault();
  var m = document.getElementById('m'); m.textContent = 'Saving…';
  fetch(API + '/consent/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token, parentName: document.getElementById('n').value, relation: document.getElementById('r').value }) })
    .then(function (r) { return r.json().then(function (j) { return [r.ok, j]; }); })
    .then(function (x) { m.textContent = x[0] ? 'Thank you. Consent recorded. Your child can now use cloud backup and Lakshya, the AI study chat.' : (x[1].error || 'Something went wrong.'); if (x[0]) document.querySelector('button[type=submit]').disabled = true; })
    .catch(function () { m.textContent = 'No connection. Please try again.'; });
});
