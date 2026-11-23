# Phase 5: Progress sync and offline

## Done
- **Cloud sync** (`jfPullProgress` / `jfPushProgress` in app.js):
  - Synced data: stats, streak, subject and difficulty stats, weak chapters, incorrect answers, profile, mistake book and flags, SRS queue, PYQ attempted, mock and rank history, sessions.
  - Stored at `users/{uid}/progress`. Rules allow only the owner, and each key is capped at 250 KB.
  - When it runs: every 30 s when something changed, when the page is hidden or closed, and on sign-out.
  - On login it merges cloud and local data: numbers take the max, arrays take the union (by id), objects merge deeply, and anything else keeps the local value.
- **File split** (`tools/split.py`):
  - `index.html` (92 KB), `styles.css`, `questions.js` (2.3 MB, cached separately), `app.js` (0.5 MB).
  - Images moved to `/img/`, which removes 1 MB of base64.
- **Self-hosted libraries** in `/vendor`: KaTeX 0.16.9 (with fonts), Firebase compat 10.12.2 SDKs, and the Outfit 400/600/800 and JetBrains Mono 400 fonts. Pages no longer load scripts or styles from jsDelivr, gstatic or Google Fonts at runtime.
- **Razorpay checkout.js** loads only when someone presses Buy.
- **Service worker** (`sw.js`, generated from `tools/sw.template.js`):
  - Precaches the shell, libraries, fonts and images.
  - Caches each page under its own URL, which fixes the bug where the privacy page was served as the app.
  - Serves `questions.js` stale-while-revalidate.
  - Its cache version is a content hash, so there is no manual bump.
- **Error reporting:**
  - `window.onerror` and `unhandledrejection` send reports to backend `POST /log` (max 10 per minute per IP, 5 per page load, no personal data).
- **Version:** `JF_CONFIG.appVersion` is 6.5 and `buildDate` is 2026-11-19.

## Workflow from now on
Edit `app.js`, `styles.css` and `questions.js` directly, then run `python3 tools/split.py --sw-only` before each deploy to refresh `sw.js`.

## Not done
- **Questions load as one file**, not lazily per subject: the code reads `Q` synchronously in about 200 places. It is now cached separately and the shell paints before it parses.
- **Modular Firebase SDK:** still the compat SDK (now self-hosted, so offline works).
- **`'unsafe-inline'` stays in the CSP:** removing it needs the 223 inline `onclick` handlers rewritten.
