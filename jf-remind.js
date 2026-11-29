/* JEEForge v7.9 — daily study reminder (IMPROVEMENTS.md Top 5 #4). Loaded after jf-start.js.
   Profile → Settings → "🔔 Daily reminder": pick a time; the phone gets one notification a day at that time, only on days
   the student has not practised yet. Uses Firebase Cloud Messaging web push:
     - this file asks for notification permission, gets an FCM token for this device and saves token + time (POST /reminder);
     - sw.js shows the push and opens the app; netlify/functions/remind.js sends it every 15 minutes (backend/lib/remind.js);
     - after the first answer each day the app pings /reminder/active, so nobody is reminded after they practised.
   Website push needs JF_CONFIG.firebaseAppId, firebaseSenderId and fcmVapidKey (Firebase console values).
   v8.0: in the Android app the reminder is a notification scheduled on the phone itself (android: Reminders.java) — no
   server and no Firebase keys, works offline. The row is always shown to signed-in users; where reminders cannot work
   (a website browser without push set up) the sheet says so. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const cfgOk = () => typeof JF_CONFIG !== 'undefined' && !!(JF_CONFIG.fcmVapidKey && JF_CONFIG.firebaseAppId && JF_CONFIG.firebaseSenderId);
  const native = () => !!(window.JFNative && JFNative.call);
  const webPush = () => cfgOk() && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window &&
    typeof _jfBackendConfigured === 'function' && _jfBackendConfigured();
  const supported = () => native() || webPush();
  const localDay = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const local = () => { try { return LS.get('jf_remind', null); } catch (e) { return null; } };
  const TIMES = []; for (let m = 6 * 60; m <= 23 * 60; m += 30) TIMES.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  const label = (t) => { const [h, m] = String(t).split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'am' : 'pm'); };

  let msgLoad = null;
  function loadMessaging() {
    if (window.firebase && firebase.messaging) return Promise.resolve();
    if (msgLoad) return msgLoad;
    msgLoad = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = '/vendor/firebase/firebase-messaging-compat.js';
      s.onload = () => res(); s.onerror = () => { msgLoad = null; rej(new Error('Could not load notifications. Check your internet.')); };
      document.head.appendChild(s);
    });
    return msgLoad;
  }
  async function deviceToken() {
    await loadMessaging();
    const app = (firebase.apps || []).find((a) => a.name === 'jfmsg') || firebase.initializeApp({
      apiKey: JF_CONFIG.firebaseApiKey, projectId: JF_CONFIG.firebaseProjectId, appId: JF_CONFIG.firebaseAppId, messagingSenderId: JF_CONFIG.firebaseSenderId
    }, 'jfmsg');
    const reg = await navigator.serviceWorker.ready;
    return app.messaging().getToken({ vapidKey: JF_CONFIG.fcmVapidKey, serviceWorkerRegistration: reg });
  }

  window.jfRenderRemindRow = function () {
    const el = $('jf-remind-row');
    if (!el) return;
    if (typeof _jfUser === 'undefined' || !_jfUser) { el.innerHTML = ''; el.style.display = 'none'; return; }
    const r = supported() ? local() : null;
    el.style.display = '';
    el.innerHTML = '<button id="jf-remind-open" data-onclick="jfOpenReminder()" style="display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;background:none;border:none;border-bottom:1px solid var(--border);cursor:pointer;text-align:left;">' +
      '<span style="font-size:18px;">🔔</span><div><div style="font-size:14px;font-weight:600;color:var(--text);">Daily reminder</div>' +
      '<div style="font-size:12px;color:var(--text3);">' + (r && r.on ? 'On at ' + esc(label(r.time)) : supported() ? 'Off · a nudge for today\'s 10' : 'In the JEEForge Android app') + '</div></div>' +
      '<span style="margin-left:auto;color:var(--text3);">›</span></button>';
  };
  window.jfOpenReminder = function () {
    if (!supported()) {
      _jfSheet('jf-remind-sheet', '<div style="font-size:17px;font-weight:800;color:var(--text);margin-bottom:6px;">🔔 Daily reminder</div>' +
        '<div style="font-size:13.5px;color:var(--text3);line-height:1.6;margin-bottom:14px;">Reminders work in the JEEForge Android app: one notification a day at the time you pick, only on days you have not practised. This browser cannot send them yet.</div>' +
        '<button class="btn-primary" style="width:100%;" data-onclick="document.getElementById(\'jf-remind-sheet\').remove()">OK</button>');
      return;
    }
    const r = local() || {};
    const cur = TIMES.includes(r.time) ? r.time : '19:00';
    _jfSheet('jf-remind-sheet',
      '<div style="font-size:17px;font-weight:800;color:var(--text);margin-bottom:4px;">🔔 Daily reminder</div>' +
      '<div style="font-size:13px;color:var(--text3);line-height:1.6;margin-bottom:12px;">One notification a day at this time, only on days you have not practised yet. Turn it off any time.</div>' +
      '<label for="jf-remind-time" style="display:block;font-size:12px;font-weight:700;color:var(--text3);margin-bottom:6px;">Remind me at</label>' +
      '<select class="inp" id="jf-remind-time" style="margin:0;">' + TIMES.map((t) => '<option value="' + t + '"' + (t === cur ? ' selected' : '') + '>' + label(t) + '</option>').join('') + '</select>' +
      '<div id="jf-remind-err" role="alert" style="color:var(--danger);font-size:12px;margin-top:8px;"></div>' +
      '<button class="btn-primary" id="jf-remind-on" style="margin-top:12px;" data-onclick="jfReminderOn()">' + (r.on ? 'Save time' : 'Turn on reminder') + '</button>' +
      (r.on ? '<button class="btn-secondary" id="jf-remind-off" style="margin-top:8px;" data-onclick="jfReminderOff()">Turn off</button>' : '') +
      '<button style="width:100%;margin-top:8px;padding:10px;border:none;background:none;color:var(--text3);font-weight:700;cursor:pointer;" data-onclick="document.getElementById(\'jf-remind-sheet\').remove()">Cancel</button>');
  };
  window.jfReminderOn = async function () {
    const t = ($('jf-remind-time') || {}).value, err = $('jf-remind-err'), btn = $('jf-remind-on');
    if (!TIMES.includes(t)) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Turning on…'; }
    try {
      if (native()) {
        const res = await JFNative.call('reminderSet', { time: t }, 60000);
        if (!res || !res.granted) throw new Error('Notifications are blocked. Allow them for JEEForge in your phone settings, then try again.');
        LS.set('jf_remind', { on: true, time: t });
        const sh0 = $('jf-remind-sheet'); if (sh0) sh0.remove();
        showToast('🔔 Reminder set for ' + label(t) + '.', 'success');
        jfRenderRemindRow();
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them for JEEForge in your phone settings, then try again.');
      const tok = await deviceToken();
      if (!tok) throw new Error('This phone could not register for notifications.');
      await jfApi('/reminder', { time: t, token: tok, app: !!(typeof JF_IS_PLAY_BUILD !== 'undefined' && JF_IS_PLAY_BUILD) });
      LS.set('jf_remind', { on: true, time: t });
      const sh = $('jf-remind-sheet'); if (sh) sh.remove();
      showToast('🔔 Reminder set for ' + label(t) + '.', 'success');
      jfRenderRemindRow();
    } catch (e) {
      if (err) err.textContent = (e && e.message) || 'Could not turn on the reminder. Try again.';
      if (btn) { btn.disabled = false; btn.textContent = 'Turn on reminder'; }
    }
  };
  window.jfReminderOff = async function () {
    try { if (native()) await JFNative.call('reminderOff', {}); else await jfApi('/reminder/off', {}); }
    catch (e) { const err = $('jf-remind-err'); if (err) err.textContent = 'Could not turn it off. Check your internet and try again.'; return; }
    LS.set('jf_remind', { on: false, time: (local() || {}).time || null });
    const sh = $('jf-remind-sheet'); if (sh) sh.remove();
    showToast('Reminder turned off.', 'info');
    jfRenderRemindRow();
  };

  // "Practised today" → no reminder tonight. Once a day, after an answer.
  const origStats = window.updateStatsFor;
  if (typeof origStats === 'function') window.updateStatsFor = function () {
    const out = origStats.apply(this, arguments);
    try {
      const r = local(), day = typeof jfISTDate === 'function' ? jfISTDate() : new Date().toDateString();
      if (native()) {   // the phone decides at reminder time whether today was practised (its own date)
        if (LS.get('jf_remind_ping', '') !== 'n' + localDay()) { LS.set('jf_remind_ping', 'n' + localDay()); JFNative.call('practised', { day: localDay() }).catch(() => LS.set('jf_remind_ping', '')); }
      } else if (r && r.on && webPush() && LS.get('jf_remind_ping', '') !== day) {
        LS.set('jf_remind_ping', day);
        jfApi('/reminder/active', {}).catch(() => LS.set('jf_remind_ping', ''));
      }
    } catch (e) {}
    return out;
  };
  const origProfile = window.renderProfile;
  if (typeof origProfile === 'function') window.renderProfile = function () {
    const out = origProfile.apply(this, arguments);
    try { jfRenderRemindRow(); } catch (e) {}
    return out;
  };
  // Tapping the notification while the app is open: go to Home, where "Today's 10" is the main action.
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'jf-reminder' && typeof switchTab === 'function') { try { switchTab('home'); } catch (x) {} }
  });
})();
