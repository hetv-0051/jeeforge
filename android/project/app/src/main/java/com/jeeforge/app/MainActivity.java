package com.jeeforge.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.Collections;

/**
 * The whole app is one screen: a WebView showing JEEForge's own pages. Free files come from inside the APK
 * (WebAssets), paid ones from the server; the page talks to Android through JFNativeBridge (Bridge).
 */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://" + WebAssets.HOST;
    private static final int REQ_NOTIF = 41;

    private FrameLayout root;
    private WebView web;
    private View splash;
    private WebAssets assets;
    private Bridge bridge;
    private Bridge.Reply notifReply;
    private boolean dark;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        ContentUpdater.applyPending(this);
        assets = new WebAssets(this);

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.brand));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.page_light));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        splash = new View(this);
        splash.setBackground(getDrawable(R.drawable.launch_screen));
        root.addView(splash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // Draw edge to edge (forced on Android 15+) and keep the page clear of the status bar, nav bar and keyboard.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            web.setPadding(0, 0, 0, 0);
            ((FrameLayout.LayoutParams) web.getLayoutParams()).setMargins(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            web.requestLayout();
            return WindowInsetsCompat.CONSUMED;
        });
        applyTheme(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setUserAgentString(s.getUserAgentString() + " JEEForgeApp/" + BuildConfig.VERSION_NAME);
        // Follow the phone's text size, but cap it so the layout still fits.
        s.setTextZoom(Math.min(130, Math.round(getResources().getConfiguration().fontScale * 100)));
        CookieManager.getInstance().setAcceptCookie(true);   // the plan gate's image cookie (same site only)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient());
        web.setDownloadListener((url, ua, cd, mime, len) -> openOutside(Uri.parse(url)));

        bridge = new Bridge(this, web);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "JFNativeBridge", Collections.singleton(ORIGIN), bridge);
        }

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        web.loadUrl(startUrl(getIntent()));
        ContentUpdater.checkInBackground(this, assets);
        Reminders.schedule(this);
    }

    /** Launcher → home; shortcut / widget / notification → ?go=…; a link to the site → that page. Always ?src=app. */
    private String startUrl(Intent i) {
        String go = i == null ? null : i.getStringExtra("go");
        Uri d = i == null ? null : i.getData();
        String code = authCode(d);
        if (code != null) return ORIGIN + "/?src=app#jfauth=" + code;   // app was restarted while Chrome signed in
        if (go == null && d != null && "https".equals(d.getScheme()) && WebAssets.HOST.equals(d.getHost())) {
            Uri.Builder b = d.buildUpon().clearQuery();
            for (String k : d.getQueryParameterNames()) if (!"src".equals(k)) for (String v : d.getQueryParameters(k)) b.appendQueryParameter(k, v);
            return b.appendQueryParameter("src", "app").build().toString();
        }
        return ORIGIN + "/?src=app" + (go != null && go.matches("[a-z0-9]{1,20}") ? "&go=" + go : "");
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String go = i.getStringExtra("go");
        Uri d = i.getData();
        String code = authCode(d);
        if (code != null) { bridge.emit("authCode", "{\"c\":\"" + code + "\"}"); return; }
        if (go == null && d != null && "https".equals(d.getScheme())) go = d.getQueryParameter("go");
        if (go != null && go.matches("[a-z0-9]{1,20}")) { bridge.emit("go", "{\"to\":\"" + go + "\"}"); return; }
        if (d != null && "https".equals(d.getScheme()) && WebAssets.HOST.equals(d.getHost())) web.loadUrl(startUrl(i));
    }

    /** v8.1: jeeforge://auth?c=<one-time code> from /app-signin.html in Chrome (Google sign-in fallback). The code is
     *  useless without the nonce the page kept, so another app sending this intent cannot sign anyone in. */
    static String authCode(Uri d) {
        if (d == null || !"jeeforge".equals(d.getScheme()) || !"auth".equals(d.getHost())) return null;
        String c = d.getQueryParameter("c");
        return c != null && c.matches("[A-Za-z0-9_-]{43}") ? c : null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { handleBack(); }

    private void handleBack() {
        String url = web.getUrl();
        Uri u = url == null ? null : Uri.parse(url);
        boolean appPage = u != null && WebAssets.HOST.equals(u.getHost()) && (u.getPath() == null || u.getPath().equals("/") || u.getPath().equals("/index.html"));
        if (!appPage && web.canGoBack()) { web.goBack(); return; }
        web.evaluateJavascript("(window.jfNativeBack && window.jfNativeBack()) ? 'y' : 'n'", v -> {
            if (!"\"y\"".equals(v)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onPause() { web.onPause(); CookieManager.getInstance().flush(); super.onPause(); }

    @Override
    protected void onDestroy() { bridge.close(); web.destroy(); super.onDestroy(); }

    /** Status bar and nav bar follow the app's light / dark theme. */
    void applyTheme(boolean isDark) {
        dark = isDark;
        int page = getColor(isDark ? R.color.page_dark : R.color.page_light);
        root.setBackgroundColor(isDark ? page : getColor(R.color.brand));
        web.setBackgroundColor(page);
        getWindow().setNavigationBarColor(page);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), root);
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(!isDark);
    }

    /** Android 13+: ask for notification permission (daily reminder). */
    void askNotifications(Bridge.Reply r) {
        if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            r.ok(Reminders.notificationsAllowed(this));
            return;
        }
        notifReply = r;
        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_NOTIF && notifReply != null) {
            Bridge.Reply r = notifReply;
            notifReply = null;
            r.ok(res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED && Reminders.notificationsAllowed(this));
        }
    }

    /** Links to other sites (WhatsApp, email, Play Store, …) open outside the app. */
    void openOutside(Uri u) {
        String sch = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        if (!(sch.equals("https") || sch.equals("http") || sch.equals("mailto") || sch.equals("tel") || sch.equals("whatsapp") || sch.equals("market"))) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (ActivityNotFoundException ignored) { }
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            return assets.serve(req);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if ("https".equals(u.getScheme()) && WebAssets.HOST.equals(u.getHost())) {
                String p = u.getPath() == null ? "/" : u.getPath();
                // The website's plans/payment page is not part of the app: plans are bought with Google Play here.
                if (p.startsWith("/plans")) { view.evaluateJavascript("window.openPlans && openPlans()", null); return true; }
                return false;
            }
            if (!req.isForMainFrame()) return false;   // an embedded frame stays in its frame
            openOutside(u);
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (splash != null) {
                View sp = splash;
                splash = null;
                sp.animate().alpha(0f).setDuration(220).withEndAction(() -> root.removeView(sp)).start();
                getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();   // the page's process was killed (low memory): start again instead of crashing
            return true;
        }
    }
}
