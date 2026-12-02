package com.jeeforge.app;

import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Messages from the page (jf-native.js): {"id","cmd","args"} → reply {"id","ok","result"|"error","code"}.
 * Events to the page: {"event","data"}. Only https://jeeforge.netlify.app main-frame pages can send (MainActivity
 * registers the listener for that origin only). Never trusts the page for plans: purchases are checked by the server.
 */
final class Bridge implements WebViewCompat.WebMessageListener {
    interface Reply { void ok(Object result); void fail(String code, String message); }

    private final MainActivity act;
    private final WebView web;
    private final Billing billing;   // v8.1: real Google Play in release; pretend Google Play (test sheet) in the test APK
    private JavaScriptReplyProxy proxy;

    Bridge(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
        this.billing = BuildConfig.DEBUG ? new FakeBilling(act, this) : new PlayBilling(act, this);
    }

    void close() { billing.close(); }

    @Override
    public void onPostMessage(WebView view, WebMessageCompat message, Uri sourceOrigin, boolean isMainFrame, JavaScriptReplyProxy reply) {
        if (!isMainFrame || !MainActivity.ORIGIN.equals(String.valueOf(sourceOrigin))) return;
        proxy = reply;
        final String id;
        final String cmd;
        final JSONObject a;
        try {
            JSONObject m = new JSONObject(String.valueOf(message.getData()));
            id = m.optString("id", "");
            cmd = m.optString("cmd", "");
            a = m.optJSONObject("args") != null ? m.optJSONObject("args") : new JSONObject();
        } catch (Exception e) { return; }
        Reply r = new Reply() {
            @Override public void ok(Object result) { send(id, true, result, null, null); }
            @Override public void fail(String code, String msg) { send(id, false, null, code, msg); }
        };
        try { handle(cmd, a, r); } catch (Exception e) { r.fail("error", String.valueOf(e.getMessage())); }
    }

    private void handle(String cmd, JSONObject a, Reply r) throws Exception {
        switch (cmd) {
            case "hello": {
                JSONObject o = new JSONObject();
                o.put("versionCode", BuildConfig.VERSION_CODE);
                o.put("versionName", BuildConfig.VERSION_NAME);
                o.put("sdk", android.os.Build.VERSION.SDK_INT);
                o.put("billing", true);
                o.put("testBuild", BuildConfig.DEBUG);   // v8.1 test APK: pretend Google Play (test purchases)
                o.put("browserSignIn", true);   // v8.1 Google sign-in fallback in a Chrome Custom Tab
                o.put("reminder", Reminders.state(act));
                r.ok(o);
                return;
            }
            case "signInGoogle": GoogleAuth.signIn(act, a.optString("clientId", ""), r); return;
            case "signInBrowser": GoogleAuth.signInBrowser(act, a.optString("nonce", ""), r); return;
            case "signOutGoogle": GoogleAuth.signOut(act); r.ok(true); return;
            case "products": {
                JSONArray ids = a.optJSONArray("ids");
                List<String> list = new ArrayList<>();
                if (ids != null) for (int i = 0; i < ids.length() && i < 30; i++) {
                    String s = ids.optString(i, "");
                    if (s.matches("[a-z0-9_.]{1,60}")) list.add(s);
                }
                billing.products(list, r);
                return;
            }
            case "buy": billing.buy(act, a.optString("id", ""), a.optString("account", ""), a.optString("oldToken", ""), r); return;
            case "restore": billing.restore(r); return;
            case "reminderSet": {
                String t = a.optString("time", "");
                if (!t.matches("([01]\\d|2[0-3]):(00|30)")) { r.fail("bad_time", "Pick a time"); return; }
                act.askNotifications(new Reply() {
                    @Override public void ok(Object granted) {
                        boolean g = Boolean.TRUE.equals(granted);
                        if (g) Reminders.set(act, t);
                        try { r.ok(new JSONObject().put("on", g).put("granted", g).put("time", t)); } catch (Exception e) { r.fail("error", null); }
                    }
                    @Override public void fail(String code, String message) { r.fail(code, message); }
                });
                return;
            }
            case "reminderOff": Reminders.off(act); r.ok(true); return;
            case "practised": Reminders.markPractised(act, a.optString("day", "")); r.ok(true); return;
            case "widget":
                TodayWidget.save(act, a.optInt("streak", 0), a.optInt("done", 0), a.optInt("total", 10), a.optBoolean("signedIn", false));
                r.ok(true);
                return;
            case "share": {
                String text = a.optString("text", "");
                if (text.length() > 4000) text = text.substring(0, 4000);
                Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                act.startActivity(Intent.createChooser(send, null));
                r.ok(true);
                return;
            }
            case "theme": act.applyTheme(a.optBoolean("dark", false)); r.ok(true); return;
            case "review": {   // Google Play's own rating card; Google limits how often it really appears
                com.google.android.play.core.review.ReviewManager rm = com.google.android.play.core.review.ReviewManagerFactory.create(act);
                rm.requestReviewFlow().addOnCompleteListener(t -> {
                    if (!t.isSuccessful()) { r.fail("unavailable", null); return; }
                    rm.launchReviewFlow(act, t.getResult()).addOnCompleteListener(x -> r.ok(true));
                });
                return;
            }
            default: r.fail("unknown", "Unknown command");
        }
    }

    void emit(String event, String dataJson) {
        post("{\"event\":" + JSONObject.quote(event) + ",\"data\":" + dataJson + "}");
    }

    private void send(String id, boolean ok, Object result, String code, String msg) {
        try {
            JSONObject o = new JSONObject().put("id", id).put("ok", ok);
            if (ok) o.put("result", result == null ? JSONObject.NULL : result);
            else o.put("code", code == null ? "error" : code).put("error", msg == null ? code : msg);
            post(o.toString());
        } catch (Exception ignored) { }
    }

    private void post(String json) {
        act.runOnUiThread(() -> { if (proxy != null) proxy.postMessage(json); });
    }
}
