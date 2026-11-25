# JEEForge: what changes from → to, across the whole ecosystem

`NEW` = your new domain, e.g. `jeeforge.in`. Decide whether the site lives at `jeeforge.in` or `www.jeeforge.in`, and
use the same one everywhere.

## A. When the domain arrives: `jeeforge.netlify.app` → `NEW`

### In the code (Claude does these, in one commit)
| # | File | From | To |
|---|---|---|---|
| 1 | `android/project/app/build.gradle` → `hostName` | `jeeforge.netlify.app` | `NEW` |
| 2 | `android/project/twa-manifest.json` → `host`, `iconUrl`, `maskableIconUrl` | `jeeforge.netlify.app` | `NEW` |
| 3 | `android/.../res/values/strings.xml` → `assetStatements` site | `https://jeeforge.netlify.app` | `https://NEW` |
| 4 | Android version | 7.7.0 (code 3) | 7.7.1 (code 4), then build a new AAB |
| 5 | `backend/.env.example`, `tools/check_live_gate.sh`, docs | `jeeforge.netlify.app` | `NEW` |

These need no change: the app reads its own address (`location.host`) for the API (`/v1`), the sign-in handler
(`/__/auth`), the plans page and the "Open the app" link.

### In the online consoles (you do these)
| # | Where | From | To |
|---|---|---|---|
| 6 | Netlify → Domain management | none | Add `NEW` and set it as **primary**. Netlify gives HTTPS and redirects `jeeforge.netlify.app` there by itself |
| 7 | Your domain seller (DNS) | none | The records Netlify shows you (A / CNAME) |
| 8 | Firebase → Authentication → Settings → Authorized domains | `jeeforge.netlify.app` | Add `NEW` and keep the old one |
| 9 | Google Cloud → Credentials → "Web client (auto created…)" → JS origins | `https://jeeforge.netlify.app` | Add `https://NEW` |
| 10 | The same client → Authorized redirect URIs | `https://jeeforge.netlify.app/__/auth/handler` | Add `https://NEW/__/auth/handler` |
| 11 | Google Cloud → API key restrictions (if set) | `jeeforge.netlify.app/*` | Add `NEW/*` |
| 12 | Razorpay → Business website | `jeeforge.netlify.app` | `https://NEW` (they may re-check Privacy, Terms, Refund and Contact) |
| 13 | Razorpay → Webhooks → URL | `https://jeeforge.netlify.app/v1/razorpay-webhook` | `https://NEW/v1/razorpay-webhook` |
| 14 | Play Console → Store listing / App content | Privacy, Delete-account and Website URLs on `jeeforge.netlify.app` | `https://NEW/privacy`, `https://NEW/delete-account`, `https://NEW` |
| 15 | Ads, social media bio, WhatsApp | links to `jeeforge.netlify.app` | `https://NEW/plans` |
| 16 | Netlify env vars `PUBLIC_SITE_URL` / `ALLOWED_ORIGINS` | not set (defaults to the primary domain) | Leave them unset. Only set them if you add a second domain. |

### Optional: email on your domain
| Where | From | To |
|---|---|---|
| Privacy, Terms, Delete-account, Refund, Contact, plans footer, app Profile, Play listing, Razorpay | `jeeforge.support@gmail.com` | `support@NEW` (free forwarding with ImprovMX/Zoho; Claude updates the pages) |

## B. Going live: test → real
| # | What | From | To |
|---|---|---|---|
| 1 | GitHub | branch `v7.7-play-app` | merged into `main` (the site goes live) |
| 2 | Firebase rules | old rules | publish `database.rules.json` (adds `pyqSolutions`) |
| 3 | Netlify env (Functions) | missing; the server says "Backend not configured yet" | `RAZORPAY_KEY_ID/SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `GROQ_API_KEY` (+ `JF_GATE_SECRET`) |
| 4 | Razorpay keys | Test keys `rzp_test_…` (for testing first) | Live keys `rzp_live_…` |
| 5 | Razorpay webhook | Test-mode webhook | Live-mode webhook with its own secret |
| 6 | Android app | `JEEForge-7.7.0-TEST.apk` (test key, shows an address bar) | `JEEForge-…-PLAY.aab` signed with your **upload key** |
| 7 | `.well-known/assetlinks.json` | only the upload key `7F:67:64:…:52:D4` | add Play's **App signing key SHA-256** (Play Console → App integrity). This removes the address bar |
| 8 | Policy pages "Last updated" | 25 November 2026 | your real launch date |
| 9 | Your account | Free | Max (Firebase → `users/<uid>/plan`, or `set-admin.js` + the Profile admin card) |
| 10 | Contact page (optional) | personal phone and home address | a business number and address |
| 11 | PYQ images (content, recommended) | cropped from FIITJEE/Aakash booklets (109 of 116 papers) | official NTA / JEE Advanced question-paper PDFs |
| 12 | Groq (AI) | free tier | paid tier when usage grows |
| 13 | Firebase plan (optional) | Spark | Blaze, for daily database backups |

## Already fixed (v7.7)
- Old address `vjeeforge.netlify.app` was still in 3 places: the Android site-verification setting, the "Try the Web
  App" link and the install helper. All now use `jeeforge.netlify.app` or the app's own address.
