# food-Donation-platform-
# Harvest Share — Food Donation Platform

A full-stack demo platform connecting food **donors** (restaurants, grocers, home
cooks) with **recipients** (shelters, food banks, families) to reduce food waste.

```
food-donation-platform/
├── backend/     Node.js + Express REST API (JWT auth, JSON file storage)
└── frontend/    Vanilla HTML/CSS/JS single-page app
```

No database server required — the backend persists to a local `data/db.json`
file, so you can run the whole thing with just Node.js installed.

---

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Open `.env` and set a real `JWT_SECRET` (any long random string is fine for local dev):

```
PORT=5000
JWT_SECRET=please_change_me_to_something_random
JWT_EXPIRES_IN=7d
```

Start the API:

```bash
npm run dev     # with nodemon, auto-restarts on changes
# or
npm start       # plain node
```

You should see:

```
🥗 Food Donation API running on http://localhost:5000
```

Verify it's alive:

```bash
curl http://localhost:5000/api/health
```

### API reference

| Method | Route                          | Auth        | Description                              |
|--------|---------------------------------|-------------|--------------------------------------------|
| POST   | `/api/auth/register`            | —           | Create a donor or recipient account       |
| POST   | `/api/auth/login`                | —           | Log in, returns a JWT                     |
| GET    | `/api/auth/me`                   | Bearer      | Get the logged-in user's profile          |
| GET    | `/api/donations`                 | —           | List donations (`?search=`, `?category=`, `?status=`) |
| GET    | `/api/donations/stats`           | —           | Aggregate counts for the landing page     |
| GET    | `/api/donations/mine`            | Bearer (donor) | Donations posted by the logged-in donor |
| GET    | `/api/donations/claimed`         | Bearer (recipient) | Donations claimed by the logged-in recipient |
| GET    | `/api/donations/:id`             | —           | Single donation detail                     |
| POST   | `/api/donations`                 | Bearer (donor) | Create a new donation listing           |
| PUT    | `/api/donations/:id`             | Bearer (donor, owner) | Edit a still-available listing   |
| DELETE | `/api/donations/:id`             | Bearer (donor, owner) | Cancel a listing                 |
| POST   | `/api/donations/:id/claim`       | Bearer (recipient) | Claim an available donation        |
| POST   | `/api/donations/:id/unclaim`     | Bearer (recipient, claimer) | Release a claim            |
| POST   | `/api/donations/:id/complete`    | Bearer (donor, owner) | Mark a claimed donation as picked up |

All authenticated routes expect `Authorization: Bearer <token>`.

---

## 2. Frontend setup

The frontend is static HTML/CSS/JS — no build step needed. Easiest options:

**Option A — VS Code Live Server extension**
Right-click `frontend/index.html` → "Open with Live Server".

**Option B — any static server**
```bash
cd frontend
npx serve .
```

**Option C — just open the file**
Double-click `frontend/index.html`. (Some browsers restrict `fetch` from `file://`
origins — Option A or B is more reliable.)

By default the frontend calls the API at `http://localhost:5000/api`. If your
backend runs elsewhere, change `API_BASE` at the top of `frontend/js/api.js`.

---

## 3. Using the app

1. Go to **Join in** and create a **Donor** account (e.g. a restaurant) and,
   in a second browser/incognito window, a **Recipient** account (e.g. a shelter).
2. As the donor, open **Dashboard** and post a donation (title, quantity,
   expiry date, pickup address/window).
3. As the recipient, go to **Browse Food**, find the listing, and click
   **Claim this**.
4. Back in the donor dashboard, click **Mark picked up** once the handoff
   happens — this marks the donation `completed` and updates the homepage stats.

---

## 4. Notes & next steps

- Storage is a flat JSON file (`backend/data/db.json`) — perfect for a demo
  or small deployment, but swap in Postgres/MongoDB for production scale or
  concurrent writers.
- Passwords are hashed with bcrypt; sessions are stateless JWTs (7-day expiry
  by default).
- To deploy, host `backend/` on any Node host (Render, Railway, Fly.io, a VPS)
  and `frontend/` as a static site (Netlify, Vercel, GitHub Pages) — just
  update `API_BASE` in `frontend/js/api.js` to your backend's public URL, and
  make sure CORS stays enabled on the backend (`cors()` is already wired up).
- Suggested next features: image uploads instead of URLs, geolocation/maps
  for pickup addresses, email notifications on claim, ratings for donors/recipients.

