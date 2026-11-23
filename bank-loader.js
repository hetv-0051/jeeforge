/* Track bank: Maths for JEE, Biology for NEET (Physics + Chemistry are in questions.js). Loaded synchronously before app.js.
   v7.6: moved out of index.html so the CSP can drop script-src 'unsafe-inline'. */
(function () {
  var t = 'jee';
  try { var p = JSON.parse(localStorage.getItem('jf_profile') || '{}'); if (p && p.exam === 'NEET') t = 'neet'; } catch (e) {}
  document.write('<script src="/questions-' + t + '.js"><\/script>');
})();
