# OstadNegar (استادنگار)

Website: https://ostadnegar.ir

A teaching assistant for language teachers: students, classes, weekly schedule, lesson reports, homework and notes. Persian and English.

```
backend/    API server: Node + Express + SQLite (login, all teaching data)
frontend/   Website: Next.js (all pages)
```

The browser only talks to the website. The website passes every `/api/...` request on to the backend
(see `frontend/next.config.ts`), so the login cookie stays on one site.

## Running it on your computer

You need Node.js 22 or newer. Use two terminals:

```bash
cd backend
npm install
npm run dev        # API on http://localhost:4000
```

```bash
cd frontend
npm install
npm run dev        # Website on http://localhost:3000
```

Then open http://localhost:3000 and sign up.

## Backend

- Database: one SQLite file, `backend/data/ostadyar.db` by default (created automatically).
  Back this file up on the server; it holds everything.
- Settings: copy `backend/.env.example` to `backend/.env` and change what you need
  (`PORT`, `DATABASE_PATH`, `NODE_ENV`, `APP_URL`, `TRIAL_DAYS`, `ZARINPAL_MERCHANT_ID`, `ZARINPAL_SANDBOX`, `ADMIN_PHONES`).
- Tests: `cd backend && npm test`
- Production: `npm run build` then `npm start`, with `NODE_ENV=production`
  (login cookies are then only sent over HTTPS).

### Login

- Teachers sign up with their name, mobile number and a password (at least 8 characters).
  Numbers are stored as `09xxxxxxxxx`; `+98…`, `0098…` and Persian digits are accepted.
- Passwords are stored as scrypt hashes. The login is a random token in an http-only cookie,
  valid for 30 days; only its hash is stored.
- 10 wrong passwords for one number (or 50 from one address) lock login for 15 minutes.
- Changing the password logs out every other device.
- Each teacher only ever sees and changes their own data.

### Subscription and Zarinpal

- New accounts get a free trial (`TRIAL_DAYS`, 14 by default). Plans: 1, 3 and 6 months
  (prices in `PLANS`, `backend/src/billing.ts`, in toman; Zarinpal is charged in rial).
- When the subscription has ended, data can still be read and exported, but changes answer `402 subscriptionRequired`.
- Paying: `POST /billing/checkout` gives a Zarinpal address; Zarinpal sends the payer back to
  `/api/billing/callback`, which confirms the payment with Zarinpal and adds the days once.
- Without `ZARINPAL_MERCHANT_ID` Zarinpal's sandbox is used: the full payment flow, no real money.
  Setting it up for real (in Persian): [ZARINPAL-FA.md](ZARINPAL-FA.md).

### Admin panel

- `/admin` on the website. Open to the mobile numbers in `ADMIN_PHONES` (comma-separated); for everyone
  else the page and its API answer "not found". Restart the API after changing it.
- Shows teacher counts by status, revenue, a 6-month revenue chart, every teacher and payment,
  and lets the admin give a teacher free days (kept in `subscription_grants`).
- Clicking a teacher opens a read-only view of their account (students, classes, lessons, notes,
  payments) with a check for odd data, and a button to download their backup. Every view and
  download is recorded in `admin_access_log` and shown on that page.

### API

All routes are under `/api`. Changes must be sent as JSON, and every change answers with all of the
teacher's data (`{ data: { students, classes, lessons, notes } }`).

| Method | Path | |
|---|---|---|
| POST | `/auth/register` | `{ name, phone, password }` |
| POST | `/auth/login` | `{ phone, password }` |
| POST | `/auth/logout` | |
| GET | `/auth/me` | the logged-in teacher |
| PATCH | `/me` | `{ name }` |
| POST | `/me/password` | `{ currentPassword, newPassword }` |
| GET | `/data` | everything |
| POST, PUT, DELETE | `/students`, `/students/:id` | |
| PATCH | `/students/:id/status` | `{ status }`; inactive students leave their classes |
| POST, PUT, DELETE | `/classes`, `/classes/:id` | |
| PATCH | `/classes/:id/status` | `{ status }` |
| PUT | `/classes/:id/lessons/:date` | lesson report for that date |
| PATCH | `/lessons/:id/homework` | `{ homeworkStatus }` |
| POST, PATCH, DELETE | `/notes`, `/notes/:id` | |
| GET | `/export` | backup file |
| POST | `/import` | replace everything with a backup |
| DELETE | `/data` | delete everything |
| GET | `/billing` | plans, subscription, past payments |
| POST | `/billing/checkout` | `{ plan: "1m" \| "3m" \| "6m", locale }` → `{ url }` (Zarinpal) |
| GET | `/billing/callback` | Zarinpal sends the payer back here |
| GET | `/plans` | public: plans and trial days (home page) |
| GET | `/admin/overview` | admin: stats, teachers, payments, gifts |
| GET | `/admin/teachers/:id` | admin: one teacher's account and data, read-only (logged) |
| GET | `/admin/teachers/:id/export` | admin: that teacher's backup file (logged) |
| POST | `/admin/teachers/:id/grant` | admin: `{ days, note }` free days |

## Server (test copy on ostadnegar.ir)

Runs on the `iran` server next to other services, kept apart from them:

- Everything is in `/opt/ostadnegar`: its own Node 22 (`node/`), versions (`releases/`, `current` points
  to the live one), and what survives deploys in `shared/`: the settings (`shared/backend.env`) and
  the database (`shared/data/ostadnegar.db`).
- pm2 apps `ostadnegar-api` (127.0.0.1:4100) and `ostadnegar-web` (127.0.0.1:3100), with memory caps.
- nginx site `/etc/nginx/sites-available/ostadnegar` (only answers for ostadnegar.ir); HTTPS by certbot.
- Files in `deploy/`. First time: `ssh iran "bash -s" < deploy/setup-server.sh`.
  Every update, from Git Bash in the project folder: `bash deploy/deploy.sh` (builds here, uploads,
  switches over; keeps the last 3 versions).
- After changing `shared/backend.env`: `ssh iran pm2 restart ostadnegar-api --update-env`.

## Frontend

- `src/lib/storage.ts` talks to the API and keeps the data in memory; `src/lib/useAppData.ts` gives it to pages.
- `src/proxy.ts` adds the language to addresses and sends visitors without a login to `/login`.
- Set `BACKEND_URL` if the API is not on `http://127.0.0.1:4000`.
- Data saved in the browser by the earlier, browser-only version can be moved into an account
  from the banner on the dashboard.
