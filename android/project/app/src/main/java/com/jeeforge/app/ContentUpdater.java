package com.jeeforge.app;

import android.content.Context;
import android.net.Uri;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Map;

/**
 * Keeps the packed web files fresh without a Play release.
 *  1. In the background, read https://jeeforge.netlify.app/app-manifest.json (sha256 of every free file).
 *  2. If it is a newer build that this app version can run (minNative ≤ versionCode) and it is a native-aware build
 *     (has jf-native.js), download only the files whose hash changed into filesDir/web-next, checking every sha256.
 *  3. Mark it ready. The swap happens at the next app start (never while a page is open), so files never mix.
 * Any error → nothing changes; the packed files keep working (also offline).
 */
final class ContentUpdater {
    private static final String ORIGIN = "https://" + WebAssets.HOST;
    private static final long MAX_BYTES = 40L * 1024 * 1024;
    private static volatile boolean running;

    private ContentUpdater() {}

    /** Before the WebView loads anything: switch to a fully downloaded update. */
    static void applyPending(Context c) {
        File next = new File(c.getFilesDir(), "web-next"), cur = new File(c.getFilesDir(), "web"), old = new File(c.getFilesDir(), "web-old");
        File ready = new File(next, ".ready");
        if (ready.isFile()) {
            deleteAll(old);
            if (cur.exists() && !cur.renameTo(old)) { deleteAll(next); return; }
            if (!next.renameTo(cur)) { old.renameTo(cur); deleteAll(next); return; }
            new File(cur, ".ready").delete();
            deleteAll(old);
        } else if (next.exists()) {
            deleteAll(next);   // a download that did not finish
        }
    }

    static void checkInBackground(Context c, WebAssets active) {
        if (running) return;
        running = true;
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try { check(app, active); } catch (Throwable ignored) { deleteAll(new File(app.getFilesDir(), "web-next")); }
            finally { running = false; }
        }, "jf-content-update").start();
    }

    private static void check(Context c, WebAssets active) throws Exception {
        String json = new String(get(ORIGIN + "/app-manifest.json?t=" + System.currentTimeMillis(), 2 * 1024 * 1024), "UTF-8");
        WebAssets.Manifest remote = WebAssets.parse(json);
        if (remote.minNative > BuildConfig.VERSION_CODE || remote.built <= active.activeBuild()) return;
        if (!remote.files.containsKey("index.html") || !remote.files.containsKey("jf-native.js")) return;   // not an app-ready build

        File next = new File(c.getFilesDir(), "web-next");
        deleteAll(next);
        if (!next.mkdirs()) return;
        long total = 0;
        for (Map.Entry<String, String> e : remote.files.entrySet()) {
            String key = e.getKey(), sha = e.getValue();
            if (sha.equals(active.bundled.get(key))) continue;            // the packed copy is current
            File dst = new File(next, key);
            File parent = dst.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new Exception("mkdir");
            File have = active.overlayFile(key);
            if (have != null && sha.equals(active.overlay.get(key))) { copy(new FileInputStream(have), dst); continue; }
            byte[] body = get(ORIGIN + "/" + encodePath(key) + "?v=" + sha.substring(0, 12), MAX_BYTES - total);
            total += body.length;
            if (!sha.equals(sha256(body))) throw new Exception("hash mismatch " + key);
            try (OutputStream out = new FileOutputStream(dst)) { out.write(body); }
        }
        try (OutputStream out = new FileOutputStream(new File(next, "manifest.json"))) { out.write(json.getBytes("UTF-8")); }
        if (!new File(next, ".ready").createNewFile()) throw new Exception("ready");
    }

    private static String encodePath(String key) {
        StringBuilder b = new StringBuilder();
        for (String seg : key.split("/")) { if (b.length() > 0) b.append('/'); b.append(Uri.encode(seg)); }
        return b.toString();
    }

    private static byte[] get(String url, long max) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(10000);
        h.setReadTimeout(20000);
        h.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (h.getResponseCode() != 200) throw new Exception("HTTP " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) {
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[32768];
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    if (out.size() > max) throw new Exception("too big");
                }
                return out.toByteArray();
            }
        } finally { h.disconnect(); }
    }

    static String sha256(byte[] b) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(b);
        StringBuilder s = new StringBuilder();
        for (byte x : d) s.append(String.format("%02x", x));
        return s.toString();
    }

    private static void copy(InputStream in, File dst) throws Exception {
        try (InputStream i = in; OutputStream out = new FileOutputStream(dst)) {
            byte[] buf = new byte[32768];
            for (int n; (n = i.read(buf)) > 0; ) out.write(buf, 0, n);
        }
    }

    static void deleteAll(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteAll(k);
        f.delete();
    }
}
