package com.jeeforge.app;

import java.util.Locale;
import java.util.Map;

/** Pure rules (unit-tested): which request path maps to which packed file, and its content type. */
final class PathRules {
    private PathRules() {}

    /** A safe manifest key for a URL path ("/" → "index.html"), or null when the path is not a plain file path. */
    static String key(String path) {
        if (path == null || path.isEmpty() || path.equals("/")) return "index.html";
        if (path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0 || path.contains("//")) return null;
        String p = path.startsWith("/") ? path.substring(1) : path;
        if (p.endsWith("/")) p = p + "index.html";
        if (!validKey(p)) return null;
        return p;
    }

    /** Manifest keys are relative, use only [A-Za-z0-9._-/] and never contain "." or ".." segments. */
    static boolean validKey(String k) {
        if (k == null || k.isEmpty() || k.length() > 300 || k.startsWith("/")) return false;
        for (int i = 0; i < k.length(); i++) {
            char c = k.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '.' || c == '_' || c == '-' || c == '/';
            if (!ok) return false;
        }
        for (String seg : k.split("/", -1)) if (seg.isEmpty() || seg.equals(".") || seg.equals("..")) return false;
        return true;
    }

    /** Netlify "pretty URLs": /privacy → privacy.html when that file is packed. */
    static String resolve(String key, Map<String, String> files) {
        if (key == null) return null;
        if (files.containsKey(key)) return key;
        if (!key.contains(".") || key.lastIndexOf('/') > key.lastIndexOf('.')) {
            String h = key + ".html";
            if (files.containsKey(h)) return h;
        }
        return null;
    }

    static String mime(String key) {
        String k = key.toLowerCase(Locale.ROOT);
        int dot = k.lastIndexOf('.');
        String ext = dot < 0 ? "" : k.substring(dot + 1);
        switch (ext) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "gif": return "image/gif";
            case "ico": return "image/x-icon";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "txt": return "text/plain";
            case "xml": return "application/xml";
            default: return "application/octet-stream";
        }
    }

    static boolean isText(String key) {
        String m = mime(key);
        return m.startsWith("text/") || m.equals("application/json") || m.equals("image/svg+xml") || m.equals("application/xml");
    }
}
