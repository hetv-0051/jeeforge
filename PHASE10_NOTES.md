# v6.8 — admin, partners, form polish

- Details form: known data shown pre-filled + locked (login email, date of birth). New: student's **personal mobile** (must differ from parent's), optional WhatsApp number.
- Free users without details: Home reminder card (Fill / ✕ snoozes for the day), until filled.
- **Owner admin** (claim `admin`): Admin panel → Students: search, expandable full record (details, DOB/consent, plan, practice), tap-to-call, CSV export. Backend `GET /admin/users`, `GET /admin/users.csv` (formula-injection safe).
- **Partners** (claim `role: partner`, set with `scripts/set-role.js`): bottom-bar **Team** tab → counts only (users, active, plans, exams, classes, states, sign-ups 30d, question reports). `GET /admin/summary`. Test asserts no names/phones/emails/PIN leak.
- Data is read by the backend with the Firebase Admin SDK on `jeeforge-v-8bf02`; rules unchanged (clients can't read other users).
- Backend tests 44/44.
