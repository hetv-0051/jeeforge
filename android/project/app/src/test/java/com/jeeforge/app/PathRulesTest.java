package com.jeeforge.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.HashMap;
import java.util.Map;

import org.junit.Test;

public class PathRulesTest {
    @Test public void rootAndFiles() {
        assertEquals("index.html", PathRules.key("/"));
        assertEquals("index.html", PathRules.key(""));
        assertEquals("index.html", PathRules.key(null));
        assertEquals("app.js", PathRules.key("/app.js"));
        assertEquals("vendor/katex/katex.min.js", PathRules.key("/vendor/katex/katex.min.js"));
    }

    @Test public void refusesTraversalAndOddPaths() {
        assertNull(PathRules.key("/../secret"));
        assertNull(PathRules.key("/a/./b.js"));
        assertNull(PathRules.key("/a//b.js"));
        assertNull(PathRules.key("/a\\b.js"));
        assertNull(PathRules.key("/a b.js"));
        assertNull(PathRules.key("/%2e%2e/x"));
        assertFalse(PathRules.validKey("/abs.js"));
        assertFalse(PathRules.validKey("a/../b"));
        assertTrue(PathRules.validKey("data/pyq/index.json"));
    }

    @Test public void prettyUrlsAndUnknown() {
        Map<String, String> f = new HashMap<>();
        f.put("privacy.html", "x");
        f.put("index.html", "y");
        assertEquals("privacy.html", PathRules.resolve(PathRules.key("/privacy"), f));
        assertEquals("index.html", PathRules.resolve(PathRules.key("/"), f));
        assertNull(PathRules.resolve(PathRules.key("/data/pyq/practice_ADV.json"), f));   // paid: goes to the server
        assertNull(PathRules.resolve(PathRules.key("/v1/plans"), f));
    }

    @Test public void mimeTypes() {
        assertEquals("text/html", PathRules.mime("index.html"));
        assertEquals("text/javascript", PathRules.mime("app.js"));
        assertEquals("font/woff2", PathRules.mime("vendor/fonts/Outfit-400-latin.woff2"));
        assertEquals("application/json", PathRules.mime("plans.json"));
        assertTrue(PathRules.isText("styles.css"));
        assertFalse(PathRules.isText("icons/icon-192.png"));
    }
}
