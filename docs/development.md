# Developer guide

```
frontend/   Next.js website (every page)
backend/    Express API and SQLite database
deploy/     Server setup, releases and backups
```

The browser only talks to the website, which passes `/api/...` on to the backend, so the login cookie stays on one site.

## Commands

| | Backend | Frontend |
|---|---|---|
| Develop | `npm run dev` | `npm run dev` |
| Check | `npm test` | `npm run lint` |
| Build and run | `npm run build`, `npm start` | `npm run build`, `npm start` |

## Settings

- **Backend:** copy `backend/.env.example` to `backend/.env`; every setting is explained there. Use `NODE_ENV=production` on a server.
- **Frontend:** set `BACKEND_URL` if the API is not on `http://127.0.0.1:4000`.
- **Database:** one file, `backend/data/ostadyar.db` by default. Back it up; it holds everything.
- **Payments:** without a merchant id, Zarinpal's sandbox is used and no real money moves. [Setup guide in Persian](../ZARINPAL-FA.md).

## Security

- Passwords are stored as scrypt hashes.
- A login is a random token in an http-only cookie. Only its hash is stored. It lasts 90 days and is renewed with use.
- Repeated wrong passwords lock login for 15 minutes.
- Changing the password logs out every other device.
- Each teacher can only reach their own data.
- When an admin opens or downloads a teacher's data, it is logged.

## Subscriptions

When a subscription ends, data can still be read and exported. Changes answer `402 subscriptionRequired`.

## API

All routes are under `/api` and take JSON. The code is in [`backend/src/app.ts`](../backend/src/app.ts).

<details>
<summary><b>Show the routes</b></summary>

| Method | Path |
|---|---|
| GET | `/auth/options`, `/auth/status`, `/auth/me` |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` |
| POST | `/auth/send-code`, `/auth/new-password`, `/auth/reset-password` |
| PATCH | `/me` |
| POST | `/me/password` |
| GET, PUT, DELETE | `/me/photo` |
| GET, DELETE | `/data` |
| POST | `/students`, `/classes`, `/notes` |
| PUT, DELETE | `/students/:id`, `/classes/:id` |
| PATCH | `/students/:id/status`, `/classes/:id/status` |
| PUT | `/classes/:id/lessons/:date` |
| PUT, DELETE | `/classes/:id/cancellations/:date/:start` |
| PATCH | `/lessons/:id/homework` |
| PATCH, DELETE | `/notes/:id` |
| GET | `/export` |
| POST | `/import` |
| GET | `/plans`, `/billing`, `/billing/callback` |
| POST | `/billing/checkout` |
| GET | `/admin/overview`, `/admin/teachers/:id`, `/admin/teachers/:id/export` |
| POST | `/admin/teachers/:id/grant`, `/admin/teachers/:id/block`, `/admin/teachers/:id/reset-password` |
| POST | `/client-errors` |
| GET | `/health` |

</details>
