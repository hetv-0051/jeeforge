# JEEForge v8.2.3: launch checklist (do these in order)

Date: 2 Dec 2026 · App file: `android/release/JEEForge-8.2.3-code10-unsigned.aab` (version code 10)

Never paste passwords, keys or JSON files into chat. Only paste them into the places listed below.

---

## Step 1: Signing key (upload key)

**What it is:** a `.jks` file that only you hold. Google uses it to check that uploads really come from you.

**Where to find it:**
- If you made one before (the `keytool` command from last time), it is the `.jks` file in the folder where you ran that command. Look for names like `jeeforge-upload.jks` or `upload-keystore.jks` in your home folder or Downloads. Its password is the one you typed then.
- If you never made one, make it now on your computer (needs Java or Android Studio installed):
  ```bash
  keytool -genkeypair -v -keystore jeeforge-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
  ```
  It asks for a password and your name and city. Write the password down.
- **Back it up** (Google Drive and a pen drive). If you lose it, you have to ask Google support for an upload key reset.
- Play Console → your app → **Test and release → App integrity → App signing**: keep "Play App Signing" ON. Google holds the real app key; yours is only the upload key.

## Step 2: Sign the AAB

On your computer, in the folder that has both files:
```bash
jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 -keystore jeeforge-upload.jks JEEForge-8.2.3-code10-unsigned.aab upload
```
- Type the keystore password when it asks.
- `upload` at the end is the alias. Use the one you chose when you made the key.
- Optional: rename the file to `JEEForge-8.2.3-code10.aab`.

**Check it worked:**
```bash
jarsigner -verify JEEForge-8.2.3-code10-unsigned.aab
```
It should say "jar verified".

**SHA-1 of the Play key, for Google sign-in:** Play Console → App integrity → App signing → copy the **App signing key certificate SHA-1** → Firebase console → Project settings → your Android app → **Add fingerprint**. You already did this; check it is there.

## Step 3: Upload the AAB (internal testing first)

1. Play Console → **Test and release → Testing → Internal testing → Create new release**.
2. Upload the signed AAB.
3. Release name: `8.2.3 (10)`.
4. Release notes: "Class 11/12/Dropper plans, monthly subscriptions, Lakshya AI chat, new notes, fixes."
5. Save → Review → **Start rollout to Internal testing**.

You need to upload the AAB before Play lets you create products (step 4).

## Step 4: Create the products in Play Console

Product IDs must match **exactly** and **cannot be reused or changed** once created. Prices are the website prices; you can change prices later.

### 4a. Subscriptions (7): Monetize with Play → Products → **Subscriptions** → Create subscription

For each one:
1. Enter the Product ID and Name.
2. Click **Add base plan**:
   - Base plan ID: `monthly`
   - Type: **Auto-renewing**
   - Billing period: **1 month**
   - Grace period: 3 days (suggested)
   - Price: set INR (Play fills the other countries).
3. Click **Activate**.

| Product ID | Name | Price / month |
|---|---|---|
| `plus11_month` | JEEForge Plus · Class 11 | ₹79 |
| `pro11_month` | JEEForge Pro · Class 11 | ₹149 |
| `plus_month` | JEEForge Plus · Class 12 | ₹99 |
| `pro_month` | JEEForge Pro · Class 12 | ₹199 |
| `plusdrop_month` | JEEForge Plus · Dropper | ₹149 |
| `prodrop_month` | JEEForge Pro · Dropper | ₹249 |
| `otherclass_month` | Other class add-on | ₹49 |

### 4b. One-time products (14): Monetize with Play → Products → **In-app products** (or **One-time products**) → Create product

| Product ID | Name | Price |
|---|---|---|
| `plus11_pass` | Plus · Class 11 · Exam pass 2027 | ₹499 |
| `plus11_pass_next` | Plus · Class 11 · Exam pass 2028 | ₹899 |
| `pro11_pass` | Pro · Class 11 · Exam pass 2027 | ₹899 |
| `pro11_pass_next` | Pro · Class 11 · Exam pass 2028 | ₹1,499 |
| `plus_pass` | Plus · Class 12 · Exam pass 2027 | ₹699 |
| `plus_pass_next` | Plus · Class 12 · Exam pass 2028 | ₹1,199 |
| `pro_pass` | Pro · Class 12 · Exam pass 2027 | ₹1,199 |
| `pro_pass_next` | Pro · Class 12 · Exam pass 2028 | ₹1,999 |
| `plusdrop_pass` | Plus · Dropper · Exam pass 2027 | ₹999 |
| `plusdrop_pass_next` | Plus · Dropper · Exam pass 2028 | ₹1,699 |
| `prodrop_pass` | Pro · Dropper · Exam pass 2027 | ₹1,599 |
| `prodrop_pass_next` | Pro · Dropper · Exam pass 2028 | ₹2,599 |
| `otherclass_pass` | Other class add-on · 2027 | ₹299 |
| `otherclass_pass_next` | Other class add-on · 2028 | ₹499 |

Set each one to **Active**.

## Step 5: Let the server talk to Google Play (service account)

1. Google Cloud console (same project as Play) → **IAM & Admin → Service accounts → Create service account**. Name it `jeeforge-play`. Skip roles → Done.
2. Open the account → **Keys → Add key → JSON**. A `.json` file downloads. Keep it secret.
3. Play Console → **Users and permissions → Invite new users**:
   - Paste the service account email (`…@….iam.gserviceaccount.com`).
   - App permissions: JEEForge.
   - Tick **View financial data** and **Manage orders and subscriptions**.
   - Invite.
4. Google Cloud → APIs & Services → Library → enable **Google Play Android Developer API**.

## Step 6: Netlify environment variables (paste here)

Netlify → your site → **Site configuration → Environment variables → Add a variable**:

| Variable | What to paste |
|---|---|
| `PLAY_SERVICE_ACCOUNT_JSON` | The **whole content** of the JSON file from step 5 |
| `PLAY_RTDN_TOKEN` | Any long random word you invent (e.g. 32 letters/numbers). Also used in step 7 |
| `PLAY_SANDBOX` | `on` while testing with tester accounts; `off` (or delete) at public launch |
| `SMTP_USER` | `jeeforge.support@gmail.com` |
| `SMTP_PASS` | Gmail **App password**: Google Account → Security → 2-Step Verification ON → App passwords → create "JEEForge" → 16 letters |
| `GROQ_API_KEY` | Should already be set (Lakshya). Check it is there |

After adding them: **Deploys → Trigger deploy → Deploy site**.

## Step 7: Subscription notifications (renewals, cancels, refunds)

1. Google Cloud console → **Pub/Sub → Topics → Create topic**, ID `play-rtdn`.
2. On that topic → **Permissions → Add principal** `google-play-developer-notifications@system.gserviceaccount.com` with role **Pub/Sub Publisher**.
3. On the topic → **Create subscription**:
   - Delivery type: **Push**
   - Endpoint: `https://jeeforge.netlify.app/v1/play/rtdn?token=YOUR_PLAY_RTDN_TOKEN` (the same word as in step 6)
4. Play Console → **Monetize with Play → Monetization setup → Real-time developer notifications**:
   - Topic name: `projects/YOUR_PROJECT_ID/topics/play-rtdn`
   - Notifications: **Subscriptions, voided purchases, and all one-time products**
   - Click **Send test notification** → Save.

Without this, a renewal still works when the student opens the app, but cancels and refunds are not seen right away.

## Step 8: Deploy the website and server (tell me "deploy")

Tell me **"deploy"**. I merge `v7.7-play-app` into `main`, and Netlify publishes the new site and server.

## Step 9: Firebase database rules (paste here)

After the deploy:
1. Firebase console → **Realtime Database → Rules**.
2. Delete everything and paste the full content of `database.rules.json` from the repo (main branch).
3. Click **Publish**.

## Step 10: Google sign-in checks (one-time)

1. Firebase → Authentication → Sign-in method: **Google enabled**.
2. Firebase → Authentication → Settings → **Authorized domains**: include `jeeforge.netlify.app` (and your own domain if you add one).
3. Google Cloud → APIs & Services → Credentials → the **Web client** → Authorized redirect URIs: add `https://jeeforge.netlify.app/__/auth/handler`. This fixes the Chrome fallback.

## Step 11: Test on your phone (internal testing)

1. Play Console → Internal testing → **Testers**: add your Gmail → copy the opt-in link → open it on your phone → install from Play.
2. Play Console → **Settings → License testing**: add your Gmail, so test purchases are not charged.
3. Test each of these:
   - Google sign-in
   - Buy `plus_month` (test card) → plan shows Plus
   - Upgrade to Pro → only one subscription in Play Store → Payments & subscriptions
   - Cancel → plan stays until the month ends
   - Buy an exam pass
   - Choose Class 11 → only Class 11 chapters

## Step 12: Store listing and policy forms (Play Console → Grow → Store presence / Policy → App content)

1. **App content:**
   - Privacy policy URL: `https://jeeforge.netlify.app/privacy`
   - Ads: No
   - App access: give a test login
   - Content rating questionnaire
   - Target audience: 13+ (mention under-18 users and parent email consent)
   - **Data safety form**: email, name, state, study progress, purchase history; encrypted in transit; users can request deletion
   - Government apps: No
   - Financial features: None
2. **Store listing:**
   - App name
   - Short description and full description (from the marketing kit)
   - Icon 512×512
   - Feature graphic 1024×500 (in `images.zip`)
   - Phone screenshots
   - Category: Education
   - Contact email: `jeeforge.support@gmail.com`
3. **Payments profile** (Play Console → Setup → Payments profile): bank account and tax details, so you can be paid.

## Step 13: Content check

Ask a teacher to check a sample of the AI-written notes and the AI-made JEE Main-style questions before launch.

## Step 14: Go live

1. Netlify: set `PLAY_SANDBOX` to `off` → redeploy.
2. Play Console → **Production → Create new release** → add the same signed AAB (or promote from internal testing) → Review → **Start rollout**.

New personal developer accounts may first need a **closed test with 12 testers for 14 days** before Production unlocks. Play Console shows this on the Dashboard if it applies.

---

### Quick list: what gets pasted where

| What | Where |
|---|---|
| Signed AAB | Play Console → Testing / Production → Create release |
| Play app-signing SHA-1 | Firebase → Project settings → Android app → Add fingerprint |
| Service-account JSON (whole text) | Netlify env `PLAY_SERVICE_ACCOUNT_JSON` |
| Random token | Netlify env `PLAY_RTDN_TOKEN` and the Pub/Sub push URL |
| Gmail app password | Netlify env `SMTP_PASS` |
| `database.rules.json` | Firebase → Realtime Database → Rules (after deploy) |
| Pub/Sub topic name | Play Console → Monetization setup → Real-time developer notifications |
| Redirect URI | Google Cloud → Credentials → Web client |
| Privacy URL | Play Console → App content → Privacy policy |

---

## After launch: PYQs to add in a later update

The app has 10,039 PYQs from 116 papers today. Counts below marked "about" are estimates from normal paper sizes.

**1. Fill gaps in papers that are only partly added (about 270 questions):**
- **JEE Main** (90 per shift, about 39 missing):
  - 2021: Aug 31 S1, Mar 17 S1
  - 2023: Apr 8 S1 (69 of 90), Apr 12 S1, Feb 1 S2, Jan 31 S1
  - 2024: Apr 9 S1, Jan 30 S2
- **JEE Advanced** (about 230 missing):
  - 2007 Paper 1 (37 added) and Paper 2 (41)
  - 2012 Paper 1 (60)
  - 2013 Paper 1 (50) and Paper 2 (56)
  - 2016 Paper 1 (53) and Paper 2 (46)
  - 2017 Paper 2 (15)
  - 2019 Paper 2 (18)
  - 2020 Paper 1 (50) and Paper 2 (34)
  - 2021 Paper 1 (17) and Paper 2 (36)
- **NEET:** 2022 (196 of 200)

**2. Whole papers or years not added yet:**
- **JEE Main 2025:** about 20 shifts, about 1,500 questions. Biggest gain; do this first.
- **JEE Main 2019 and 2020.**
- **JEE Advanced:**
  - 2008–2011, 2014, 2015, 2018, 2022 (both papers each)
  - 2012 Paper 2, 2017 Paper 1, 2019 Paper 1
- **NEET:** years before 2020.

After adding, run `node tools/facts.js`, then update the marketing numbers.
