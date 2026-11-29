/* v8.1 Android app: Google sign-in in real Chrome (Custom Tab), used when the phone's account picker cannot sign in.
   Google blocks its sign-in page inside app WebViews, but allows it in Chrome. Flow:
   app opens /app-signin.html#n=<nonce> in a Custom Tab → Firebase signInWithRedirect (this site's /__/auth/handler) →
   POST /v1/auth/app-code {nonce} with the Firebase ID token → one-time code (2 min) → back to the app with
   intent://auth?c=<code> (only com.jeeforge.app can open it) → the app swaps code + its own nonce for a custom token.
   The Chrome session is signed out again at once, so nothing stays signed in outside the app. No inline scripts (CSP). */
(function () {
  'use strict';
  // Same public Firebase values as JF_CONFIG in app.js (tools/e2e_appsignin.js checks they match).
  var FB = { apiKey: 'AIzaSyDuUJ8r1yG5TO92JTJVR9ssbRHW-2bZSzU', projectId: 'jeeforge-v-8bf02' };
  var API = document.querySelector('meta[name="jf-api"]').content.replace(/\/$/, '');
  var PKG = 'com.jeeforge.app';
  var $ = function (id) { return document.getElementById(id); };
  function say(h, m, bad) { $('h').textContent = h; $('m').textContent = m || ''; $('m').className = bad ? 'bad' : ''; }
  function log(msg) {
    try { fetch(API + '/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ v: 'signin', msg: String(msg).slice(0, 300), src: 'app-signin.js', line: 0, ua: navigator.userAgent.slice(0, 60) }) }); } catch (e) {}
  }
  var ss = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
             set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
             del: function (k) { try { sessionStorage.removeItem(k); } catch (e) {} } };

  // The nonce comes in the #fragment (never sent to any server) and is kept for the trip to Google and back.
  var m = /[#&]n=([A-Za-z0-9_-]{22,128})/.exec(location.hash);
  if (m) { ss.set('jf_app_nonce', m[1]); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  var nonce = ss.get('jf_app_nonce');
  if (!nonce) { say('Open this from the app', 'Go back to the JEEForge app and tap "Continue with Google" again.', true); return; }
  if (!window.firebase || !firebase.initializeApp) { say('Could not load sign-in', 'Check your internet and try again from the app.', true); log('firebase sdk missing'); return; }

  firebase.initializeApp({ apiKey: FB.apiKey, authDomain: location.host, projectId: FB.projectId });
  var auth = firebase.auth();
  try { auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (e) {}
  var provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  function start() { ss.set('jf_app_started', '1'); auth.signInWithRedirect(provider).catch(fail); }
  $('go').addEventListener('click', function () { $('go').hidden = true; say('Signing in with Google…', 'Opening Google…'); start(); });

  function fail(e) {
    var code = (e && e.code) || 'error';
    log('custom tab sign-in failed: ' + code);
    var msg = code === 'auth/network-request-failed' ? 'No internet connection. Connect and try again.'
      : code === 'auth/unauthorized-domain' ? 'Google sign-in is not set up for this site yet (' + code + '). Use email in the app for now.'
      : 'Google sign-in did not work (' + code + '). Try again, or use email in the app.';
    say('Sign-in did not finish', msg, true);
    $('go').hidden = false;
  }

  function backToApp(code) {
    var url = 'intent://auth?c=' + encodeURIComponent(code) + '#Intent;scheme=jeeforge;package=' + PKG + ';end';
    var a = $('back'); a.href = url; a.hidden = false;
    say('Signed in', 'Going back to the app… If nothing happens, tap the button.');
    // Chrome may need a tap to leave for the app; try once by itself.
    setTimeout(function () { try { location.href = url; } catch (e) {} }, 150);
  }

  auth.getRedirectResult().then(function (r) {
    var user = (r && r.user) || auth.currentUser;
    if (!user) {
      if (ss.get('jf_app_started')) { ss.del('jf_app_started'); say('Sign-in was not finished', 'Tap the button to try again.'); $('go').hidden = false; return; }
      return start();
    }
    say('Signed in', 'Finishing…');
    return user.getIdToken().then(function (idt) {
      return fetch(API + '/auth/app-code', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idt },
        body: JSON.stringify({ nonce: nonce }) });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) { if (!res.ok || !j.code) throw { code: 'server/' + res.status, message: j.error }; return j.code; });
    }).then(function (code) {
      ss.del('jf_app_nonce'); ss.del('jf_app_started');
      return auth.signOut().catch(function () {}).then(function () { backToApp(code); });
    });
  }).catch(fail);
})();
