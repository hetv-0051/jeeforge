# JEEForge — every key and account you need, and where to get it
Updated 26 Nov 2026 (v8.0). Order: do §1 → §2 → §3 → §4 → §5. The launch checklist is `ROADMAP.md` §2.

**Rule for secrets:** a 🔒 secret goes ONLY into Netlify's environment variables (or Play Console). Never into git, a
chat, an email or a screenshot. 🌐 public values are safe in the code; you can send those to me.

## Where secrets go: Netlify
Netlify → your site → **Site configuration → Environment variables → Add a variable**. For each one: scope
**Functions**, tick **Contains secret values**. After adding or changing any of them: **Deploys → Trigger deploy →
Deploy site** (the server reads them only when it is deployed). Check: open `https://jeeforge.netlify.app/v1/health`;
it should say `{"ok":true}`, and `/v1/plans` should stop saying "Backend not configured yet".

## 1. Firebase (the database and sign-in you already use)
| Name | Kind | Where to get it | Where it goes |
|---|---|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | 🔒 | Firebase console → ⚙ Project settings → **Service accounts** → **Generate new private key** → a `.json` file downloads. Open it and copy the whole text. | Netlify env var (paste the whole JSON) |
| `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` | 🔒 | Same file: the `client_email` and `private_key` values. | Netlify, **only if** Netlify says your variables are too large (functions get about 4 KB in total). Then use these two instead of the JSON. |
| Database rules | — | Copy `database.rules.json` from the repo. | Firebase → Realtime Database → **Rules** → paste → **Publish** |
| `googleWebClientId` | 🌐 | Firebase → **Authentication → Sign-in method → Google** → open it → **Web SDK configuration → Web client ID** (ends in `.apps.googleusercontent.com`). | `app.js` → `JF_CONFIG.googleWebClientId`, or send it to me |
| Android app + SHA-1 fingerprints | 🌐 | Firebase → ⚙ Project settings → **Your apps → Add app → Android**, package name `com.jeeforge.app`. Then **Add fingerprint** three times: (1) your upload key: `keytool -list -v -keystore upload-keystore.jks -alias upload`; (2) Play Console → **App integrity → App signing** → "App signing key certificate" SHA-1; (3) test APKs: `F6:7A:42:CD:58:7B:EC:3C:9C:D7:0F:0B:2A:59:B3:6D:D6:95:2D:82` (v8.0) and `C3:F4:C9:C4:2B:BD:09:69:54:19:0E:5E:B7:87:85:36:16:EC:21:9D` (v8.1) | Firebase only. Needed for "Continue with Google" inside the app. |
| `firebaseAppId`, `firebaseSenderId`, `fcmVapidKey` | 🌐 | Website reminders only (the app does not need them). ⚙ Project settings → **General → Your apps → web app** → `appId`; **Project number** (yours is `886813888833`) = sender id; **Cloud Messaging → Web Push certificates → Generate key pair** → the key. | `app.js` → `JF_CONFIG`, or send to me. Optional. |

## 2. Razorpay (payments on the website)
1. Sign up at **razorpay.com** and finish **account activation** (KYC: PAN, bank account, business details). Give the
   website as `https://jeeforge.netlify.app`. Razorpay checks that the site has Privacy, Terms, Refund and Contact pages;
   ours are `/privacy.html`, `/terms.html`, `/refund.html`, `/contact.html`. Until activation you can only use **Test mode**.
2. Keys: Razorpay Dashboard → **Account & Settings → API Keys → Generate Key**. Do this once in **Test mode** (keys
   start `rzp_test_`) to try it, and again in **Live mode** (`rzp_live_`) for real money. The secret is shown only once.
3. Webhook: **Account & Settings → Webhooks → Add New Webhook**
   - URL: `https://jeeforge.netlify.app/v1/razorpay-webhook`
   - Secret: make up a long random text (this becomes `RAZORPAY_WEBHOOK_SECRET`)
   - Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, `payment_link.paid`
     (the last one is for "Ask a parent to pay" links).

| Name | Kind | Value | Where it goes |
|---|---|---|---|
| `RAZORPAY_KEY_ID` | 🔒 | Key Id from step 2 (`rzp_test_…` first, later `rzp_live_…`) | Netlify env var |
| `RAZORPAY_KEY_SECRET` | 🔒 | Key Secret from step 2 | Netlify env var |
| `RAZORPAY_WEBHOOK_SECRET` | 🔒 | The secret you typed in step 3 | Netlify env var |

⚠️ The server (`/v1`: AI, limits, Play purchase checks too) does not start without `RAZORPAY_KEY_ID` and
`RAZORPAY_KEY_SECRET`. Test-mode keys are enough to start it while activation is pending.

Test: in Test mode buy a plan on the website with Razorpay's test card or test UPI; the plan should unlock. Then switch
all three values to the Live ones (and add the webhook again in Live mode — test and live webhooks are separate).

## 3. Groq (AI doubts and AI solutions)
| Name | Kind | Where to get it | Where it goes |
|---|---|---|---|
| `GROQ_API_KEY` | 🔒 | **console.groq.com → API Keys → Create API Key** (starts `gsk_`). Check their pricing/limits page for your expected use. | Netlify env var |
| `AI_MODEL`, `AI_VISION_MODEL` | optional | Only to change the model; defaults are set in the code. | Netlify env var |

## 4. Google Play (the Android app and payments inside it)
1. **Developer account:** play.google.com/console → sign up (one-time registration fee, identity verification).
   New personal accounts must run a **closed test with at least 12 testers for 14 days** before production.
2. **Payments profile (merchant account):** Play Console → **Settings → Payments profile** → create/link it. You cannot
   sell anything in the app without it. Google pays you out from here.
3. **Upload key** (you already have `android/signing/upload-keystore.jks` + `keystore.properties` — back them up;
   never commit them). Turn on **Play App Signing** when you upload the first bundle.
4. **Upload the 8.0.0 bundle** (versionCode 6) to **Internal testing** first. Play only lets you create products after
   a build that uses Google Play Billing has been uploaded (8.0.0 does).
5. **Products:** **Monetize with Play → Products → One-time products → Create**, with these exact IDs and your prices
   (website prices shown): `plus_month` ₹99 · `plus_pass` ₹699 · `plus_pass_next` ₹1,199 · `pro_month` ₹199 ·
   `pro_pass` ₹1,199 · `pro_pass_next` ₹1,999 · `parent_month` ₹49 · `parent_pass` ₹299 · `parent_pass_next` ₹499.
   Activate each one.
6. **Let our server check purchases:** Play Console → **Users and permissions → Invite new users** → the
   `client_email` from the Firebase service-account file (§1) → app permissions **View financial data** and
   **Manage orders and subscriptions** → Invite. (Nothing new goes into Netlify; the server reuses that service account.
   A separate account is possible via `PLAY_SERVICE_ACCOUNT_JSON`, but it may not fit Netlify's 4 KB.)
7. **Refund notices (Real-time developer notifications):**
   1. console.cloud.google.com → pick the Firebase project → **Pub/Sub → Topics → Create topic**, e.g. `play-rtdn`.
   2. On that topic → **Permissions → Add principal** `google-play-developer-notifications@system.gserviceaccount.com`
      with role **Pub/Sub Publisher**.
   3. Make up a long random text: this is `PLAY_RTDN_TOKEN` (🔒, Netlify env var).
   4. On the topic → **Create subscription** → delivery type **Push** → endpoint
      `https://jeeforge.netlify.app/v1/play/rtdn?token=<your PLAY_RTDN_TOKEN>`.
   5. Play Console → **Monetize with Play → Monetization setup → Real-time developer notifications** → topic name
      `projects/<your-project-id>/topics/play-rtdn` → tick voided purchases → **Send test notification** → Save.
8. **Testers who can buy without being charged:** Play Console → **Settings → License testing** → add your Gmail
   addresses. They see "Test card, always approves".

| Name | Kind | Where it goes |
|---|---|---|
| `PLAY_RTDN_TOKEN` | 🔒 | Netlify env var (and inside the Pub/Sub push URL) |
| `PLAY_SERVICE_ACCOUNT_JSON` | 🔒 optional | Netlify, only if you use a separate service account for Play |

## 5. Optional settings
| Name | Default | Change it when |
|---|---|---|
| `PUBLIC_SITE_URL` | the Netlify site URL | you move to your own domain |
| `ALLOWED_ORIGINS` | the site URL | the API must accept calls from another domain |
| `FIREBASE_DB_URL` | your current database | you change the database |

## Quick check: the full list for Netlify
Required: `FIREBASE_SERVICE_ACCOUNT_JSON` (or `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`), `RAZORPAY_KEY_ID`,
`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `GROQ_API_KEY`, `PLAY_RTDN_TOKEN`.
Public values for the code (send to me): `googleWebClientId` (needed for Google sign-in in the app); optionally
`firebaseAppId` and `fcmVapidKey` (website reminders).

## WhatsApp weekly parent report (v8.1, optional)
Off until all six values are in Netlify → Environment variables (Functions). Until then the parent page shows no
WhatsApp box, and students can still send the report themselves with "Send on WhatsApp" (Profile → Parent corner).

| Key | Where | Notes |
|---|---|---|
| `WA_TOKEN` | Meta for Developers → your app → WhatsApp → API setup: a **permanent** system-user access token | Secret |
| `WA_PHONE_ID` | Same page: "Phone number ID" of your WhatsApp Business number | Not the phone number itself |
| `WA_TEMPLATE` | WhatsApp Manager → Message templates → create a **Utility** template, e.g. `jf_weekly_report`, language English | Body with 4 variables (below); wait for approval |
| `WA_APP_SECRET` | Meta app → Settings → Basic → App secret | Checks webhook signatures |
| `WA_VERIFY_TOKEN` | Any long random text you make up | Same text in the webhook setup |
| `WA_LINK_KEY` | Any long random text (≥ 32 characters) you make up; never change it later | Encrypts stored numbers and links |

Webhook (for STOP): Meta app → WhatsApp → Configuration → Callback URL `https://jeeforge.netlify.app/v1/whatsapp/webhook`,
Verify token = `WA_VERIFY_TOKEN`, subscribe to **messages**.

Template body (suggested, our own wording; Meta must approve it):
> JEEForge weekly report: {{1}} answered {{2}} questions this week with {{3}} correct. See the full report: {{4}}
> Reply STOP to stop these messages.

Sends every Sunday at 7 pm IST (`netlify.toml` → `parentwa`), only to parents who opted in on their report page, only
while the Parent add-on is active, and for students under 18 only after the parent consent step.

## Testing payments (v8.1) — see `PAYMENTS.md`
| Key | Value | Notes |
|---|---|---|
| `TESTER_EMAILS` | Comma-separated tester emails (e.g. your 12 closed-test testers) | They get Pro while testing and see Profile → 🧪 Test tools. You can also manage the list in Admin → Testers |
| `PLAY_SANDBOX` | `on` while testing the side-loaded test APK; **empty after the closed test** | Lets testers' "pretend Google Play" purchases (test APK) through. Real Play purchases do not need it |
| `JF_GATE_SECRET` | Any random text, 32+ characters | **Required**: protects paid past papers (edge function). Without it those files answer 503 |

## v8.2.3 Parent-consent email (needed before launch)
Under-18 students: we email the parent the consent link. Until these are set, the app falls back to the old
"student shares the link" way, which does NOT match the Privacy Policy, so set them before launch.
| Netlify env var (Functions, secret) | Where to get it |
|---|---|
| `SMTP_USER` | `jeeforge.support@gmail.com` |
| `SMTP_PASS` | Google Account of that address → Security → turn on 2-Step Verification → **App passwords** → create one named "JEEForge" → the 16-letter password (no spaces) |
Optional: `SMTP_HOST` (default smtp.gmail.com), `SMTP_PORT` (465), `MAIL_FROM` (default "JEEForge <SMTP_USER>"). Gmail sends up to about 500 emails a day.
