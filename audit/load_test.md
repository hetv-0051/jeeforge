# Load test (v8.1)

Script: `tools/load/load_test.js` (no extra packages). Each virtual user loops **GET /plans → POST /usage/question →
POST /ai/chat**, then pauses (`--think`). Raw results: `tools/load/results-local-think350.json` (stress) and
`results-local-think4000.json` (realistic).

## What was measured here (29 Nov 2026)

There is no staging deploy or Firebase / Groq key in this sandbox, so this run is **local**. The real `backend/app.js`
(all middleware: helmet, CORS, rate limits, auth check, quotas) runs in-process. Fake Firebase adds **25 ms per
database read/write**, and a fake AI adds **900 ms per answer**. This measures *our* code and limits, not Netlify, Firebase or Groq.
Every virtual user has its own IP and account, as students on phones do.

### Realistic: about 4 s between actions (a fast student)

| Users | Requests/s (each route) | /plans p50 / p95 | /usage/question p50 / p95 | /ai/chat p50 / p95 / p99 | Server errors (5xx) |
|---:|---:|---|---|---|---:|
| 50 | 10.4 | 1 / 77 ms | 54 / 56 ms | 105 / 1007 / 1009 ms | 0 |
| 200 | 40.5 | 1 / 194 ms | 54 / 56 ms | 104 / 1007 / 1008 ms | 0 |
| 500 | 97.3 | 1 / 702 ms | 54 / 59 ms | 105 / 1012 / 1196 ms | 0 |

- `/ai/chat`: 1,500 of 3,457 answered at 500 users; the rest got **429** by design. Free allows 3 AI doubts a day,
  and there is a per-user burst limit of 5 a minute. No request failed.
- `/usage/question` ≈ 2 database round trips (54 ms = 2 × 25 ms + overhead). About 5 database operations per user round in total.
- The /plans p95 rise at 500 users is the single Node process here (load generator + server on one CPU). On Netlify,
  each function instance serves one request at a time and Netlify adds instances.

### Stress: about 0.35 s between actions (≈ 400 requests per user per minute)

| Users | Requests/s (each route) | Answered (200) vs refused (429) on /plans | 5xx |
|---:|---:|---|---:|
| 50 | 110 | 1,000 / 1,255 | 0 |
| 200 | 467 | 3,000 / 6,562 | 0 |
| 500 | 1,068 | 6,049 / 16,318 | 0 |

The general limiter (60 requests per minute per IP, `backend/app.js`) refuses the excess with 429 and never falls over.
This is the protection against a script hammering the API.

## Limits that will matter first (check the numbers in each console; providers change them)

| Service | What limits us | When it bites | What to do |
|---|---|---|---|
| **Groq (AI doubts)** | Per-model requests-per-minute and tokens-per-minute limits on the free tier (console.groq.com → Settings → Limits) | Soon after launch: every Plus/Pro student can send AI doubts, and 500 students online at once can send tens of doubts per minute | Move to Groq's paid (Developer) tier before launch week. The app already shows "Too many doubts at once" on 429 |
| **Firebase Realtime Database, Spark (free)** | 100 simultaneous connections, 1 GB stored, 10 GB downloaded per month | Connections: each warm Netlify function instance keeps one firebase-admin connection, so > 100 instances at a busy moment fails. Browsers and the app use short REST calls, not live connections. Downloads: progress sync + plan reads | **Blaze (pay as you go)** before the closed test ends. Same free quota, then pay per GB; 200,000 simultaneous connections per database |
| **Netlify Functions** | Function time limit (10 s by default for synchronous functions) and your plan's monthly invocations/credits | AI answers must finish in time; every practice question = 1 `/usage/question` call (≈ 30 per Free student a day) | Keep the AI timeout below the function limit. Watch Netlify → Usage after the first week; upgrade the plan if invocations near the cap |
| **Netlify bandwidth** | Monthly bandwidth of your plan | PYQ images (10,000+) on the website. The Android app serves the free files from the APK | Watch Usage; images are already WebP |

## How to run against staging (owner)

1. Netlify → Deploys → open a **deploy preview** of this branch; set its environment (Functions) with test keys:
   Firebase service account of a **test** Firebase project, and a mock or low-limit AI key.
2. Get a Firebase ID token for a test account (Profile → 🛠 Admin, or `firebase auth:sign-in` in the test project).
3. Run: `node tools/load/load_test.js --url https://deploy-preview-<n>--jeeforge.netlify.app/v1 --token <ID token> --users 50,200 --think 4000 --seconds 60`
   (the script refuses the live site unless `--i-know-this-is-production` is given; do not use it on production).
4. Note p95, errors, and in Netlify → Functions → api → logs the **cold start** (first request after idle), and in
   Firebase → Realtime Database → Usage the connections and GB downloaded during the run.
