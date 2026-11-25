package com.jeeforge.app;

import android.content.Context;
import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Serves https://jeeforge.netlify.app/<file> from inside the app when the file is one of the packed FREE files
 * (assets/www + asset-manifest.json), or from a newer verified copy downloaded by ContentUpdater (filesDir/web).
 * Anything else (paid files under /data/pyq, the API at /v1, Firebase auth pages) returns null → normal network.
 */
final class WebAssets {
    static final String HOST = "jeeforge.netlify.app";

    private final AssetManager am;
    final Map<String, String> bundled;
    final long bundledBuild;
    Map<String, String> overlay;   // complete newer manifest (null when the packed files are newest)
    long overlayBuild;
    final File overlayDir;

    WebAssets(Context c) {
        am = c.getAssets();
        Manifest b = readAsset(am);
        bundled = b.files;
        bundledBuild = b.built;
        overlayDir = new File(c.getFilesDir(), "web");
        Manifest o = readFile(new File(overlayDir, "manifest.json"));
        if (o != null && o.built > bundledBuild && o.minNative <= BuildConfig.VERSION_CODE && o.files.containsKey("index.html")) {
            overlay = o.files;
            overlayBuild = o.built;
        }
    }

    long activeBuild() { return overlay != null ? overlayBuild : bundledBuild; }

    /** File in filesDir/web when the active copy of key differs from the packed one, else null. */
    File overlayFile(String key) {
        if (overlay == null) return null;
        String h = overlay.get(key);
        if (h == null || h.equals(bundled.get(key))) return null;
        File f = new File(overlayDir, key);
        return f.isFile() ? f : null;
    }

    WebResourceResponse serve(WebResourceRequest r) {
        if (!"GET".equalsIgnoreCase(r.getMethod())) return null;
        Uri u = r.getUrl();
        if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) return null;
        Map<String, String> files = overlay != null ? overlay : bundled;
        String key = PathRules.resolve(PathRules.key(u.getPath()), files);
        if (key == null && overlay != null) key = PathRules.resolve(PathRules.key(u.getPath()), bundled);
        if (key == null) return null;
        try {
            InputStream in;
            File f = overlayFile(key);
            if (f != null) in = new FileInputStream(f);
            else if (bundled.containsKey(key)) in = am.open("www/" + key);
            else return null;
            WebResourceResponse res = new WebResourceResponse(PathRules.mime(key), PathRules.isText(key) ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("X-Content-Type-Options", "nosniff");
            res.setResponseHeaders(h);
            res.setStatusCodeAndReasonPhrase(200, "OK");
            return res;
        } catch (Exception e) {
            return null;   // fall back to the network copy
        }
    }

    static final class Manifest {
        final Map<String, String> files = new HashMap<>();
        long built;
        int minNative = 1;
    }

    static Manifest parse(String json) throws Exception {
        JSONObject o = new JSONObject(json);
        Manifest m = new Manifest();
        m.built = o.optLong("built", 0);
        m.minNative = o.optInt("minNative", 1);
        JSONObject f = o.getJSONObject("files");
        for (Iterator<String> it = f.keys(); it.hasNext(); ) {
            String k = it.next();
            String h = f.getString(k);
            if (PathRules.validKey(k) && h.matches("[0-9a-f]{64}")) m.files.put(k, h);
        }
        return m;
    }

    private static Manifest readAsset(AssetManager am) {
        try (InputStream in = am.open("www/asset-manifest.json")) { return parse(readAll(in)); }
        catch (Exception e) { return new Manifest(); }
    }

    static Manifest readFile(File f) {
        if (!f.isFile()) return null;
        try (InputStream in = new FileInputStream(f)) { return parse(readAll(in)); }
        catch (Exception e) { return null; }
    }

    static String readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }
}
