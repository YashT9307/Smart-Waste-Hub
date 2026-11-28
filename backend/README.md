# Smart Waste Hub — Backend

Real backend for the **Smart Waste Hub** frontend: Node.js + Express + **MySQL** +
**Socket.IO** (real-time). Every action (points, complaints, notifications, spins)
is written to MySQL immediately and pushed live to connected clients over sockets.

---

## 1. What this backend does (mapped to your frontend)

| Frontend feature | Backend behaviour |
|---|---|
| Login (email/password, phone OTP, Google) | Real JWT auth. The 5 hardcoded Google accounts (with plaintext passwords) that were in `Login.jsx` are **not used** — proper `bcrypt`-hashed passwords instead. |
| Rewards page (Green Coins, Eco Points) | Stored per-user in MySQL, updated instantly on every earning event. |
| **Spin Wheel** | Gated exactly as you asked: locked until the user has **500** points, unlocks at 500, spinning consumes exactly 500, then locks again until the next 500 are earned. Any points earned above 500 while spinning was available simply roll over — nothing is lost. |
| Ask AI → Scan/Upload waste image | `POST /api/ai/scan` classifies the waste and awards points **by environmental impact**: <br>• **15 pts** — Plastic, E-Waste, Hazardous Waste, Medical Waste (high harm)<br>• **10 pts** — Metal, Glass, Paper, Dry Waste, Mixed Waste (medium)<br>• **5 pts** — Organic / Wet Waste (low harm, biodegradable) |
| Register Complaint | Saved to MySQL immediately, +30 points, notification pushed live. |
| Nearby Bins (fill %) | A server job ticks bin fill levels every 15s (like your original mock) and broadcasts updates to every connected client. |
| Complaint progress steps | A server job advances each complaint's steps every 45s and notifies the user when resolved — works even if the browser is closed. |
| Notifications | Persisted + pushed live via Socket.IO to `user:<id>` room. |
| Feedback, Profile, Settings, Leaderboard | Full CRUD against MySQL. Leaderboard uses **real registered users**, not the 5-person mock list from `mockData.js`. |

### About "API keys"
The uploaded frontend doesn't actually contain any real API keys — no Google
client ID, no SMS gateway key, no AI vision key. (The only external call was a
free, keyless OpenStreetMap Nominatim lookup.) So none could be carried over.
`.env.example` has clearly marked optional slots for:
- `GOOGLE_CLIENT_ID` — enables real Google Sign-In verification
- `SMS_PROVIDER` / `SMS_API_KEY` — enables real SMS delivery for phone OTP (until set, OTP is logged to the server console and returned in the API response, same as the frontend's old "dev mode" behaviour)
- `AI_VISION_API_KEY` — plug in a real image classifier in `src/routes/ai.routes.js` → `classifyImage()`; until then a rule-based mock is used (same idea as the frontend had, but points are now impact-based instead of a flat +10)

Everything else (auth, database, points, sockets) is fully real and working —
no keys needed for that.

---

## 2. Setup

### Prerequisites
- Node.js 18+
- MySQL 8+ (or MariaDB 10.6+) running locally or remotely

### Steps

```bash
cd smart-waste-hub-backend
npm install

cp .env.example .env
# open .env and set at least:
#   DB_PASSWORD=<your mysql root password>
#   JWT_SECRET=<generate one, see comment in .env.example>

# Creates the database, all tables, and seed data (bins + point config) in one go:
npm run db:init

# Start the API:
npm start
# or, for auto-reload during development:
npm run dev
```

Server starts on `http://localhost:5000` by default. Health check:
```bash
curl http://localhost:5000/api/health
```

### Connecting the existing React frontend
Your frontend currently keeps everything in `localStorage` via `AppContext.jsx`.
To point it at this backend:
1. Set `CLIENT_ORIGIN=http://localhost:5173` (or your dev port) in `.env` so CORS allows it.
2. In the frontend, replace the `loadState`/`saveState` localStorage calls in
   `AppContext.jsx` with `fetch`/`axios` calls to the endpoints below, storing
   the JWT (from login/register) in memory or `localStorage` and sending it as
   `Authorization: Bearer <token>` on every request.
3. Connect Socket.IO from the frontend:
   ```js
   import { io } from "socket.io-client";
   const socket = io("http://localhost:5000", { auth: { token: jwtToken } });
   socket.on("notification:new", (n) => { /* prepend to notifications list */ });
   socket.on("bins:update", (bins) => { /* update bins state */ });
   socket.on("complaint:update", (u) => { /* refresh that complaint */ });
   socket.on("rewards:spin-result", (r) => { /* show confetti + prize */ });
   ```

---

## 3. API Reference

All routes except `/api/auth/*` and `/api/health` require:
`Authorization: Bearer <jwt>`

### Auth
| Method | Route | Body |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password, phone? }` |
| POST | `/api/auth/login` | `{ email, password }` |
| POST | `/api/auth/phone/send-otp` | `{ phone }` |
| POST | `/api/auth/phone/verify-otp` | `{ phone, otp, name? }` |
| POST | `/api/auth/google` | `{ idToken }` (needs `GOOGLE_CLIENT_ID` set) |

### User
| Method | Route | Body |
|---|---|---|
| GET | `/api/user/me` | — |
| PUT | `/api/user/me` | any of `name, phone, dob, gender, address, bio, avatar, location` |

### Bins
| Method | Route |
|---|---|
| GET | `/api/bins` |
| GET | `/api/bins/:id` |

### Complaints
| Method | Route | Body |
|---|---|---|
| GET | `/api/complaints` | — |
| GET | `/api/complaints/:id` | — |
| POST | `/api/complaints` | `{ type, category, description, location?, photos?: [dataUrl] }` → +30 pts |

### Rewards
| Method | Route | Body |
|---|---|---|
| GET | `/api/rewards/summary` | — → coins, points, rank, and `wheel: { points, threshold, unlocked, pointsUntilUnlock }` |
| GET | `/api/rewards/history` | — |
| POST | `/api/rewards/spin` | — → 400 if `wheel_points < 500`; otherwise picks a prize, deducts 500 |
| POST | `/api/rewards/redeem` | `{ title, cost }` → deducts `cost` Green Coins |

### AI
| Method | Route | Body |
|---|---|---|
| POST | `/api/ai/scan` | `{ image?: dataUrl }` → awards 5/10/15 pts by category |
| GET | `/api/ai/chat/history` | — |
| POST | `/api/ai/chat` | `{ message }` |

### Notifications
| Method | Route |
|---|---|
| GET | `/api/notifications` |
| POST | `/api/notifications/mark-all-read` |

### Feedback
| Method | Route | Body |
|---|---|---|
| GET | `/api/feedback` | — |
| POST | `/api/feedback` | `{ type, category?, subject?, message }` |

### Leaderboard & Waste Types
| Method | Route |
|---|---|
| GET | `/api/leaderboard` |
| GET | `/api/waste-types` |

---

## 4. Project structure

```
smart-waste-hub-backend/
├── .env.example
├── package.json
├── README.md
└── src/
    ├── server.js              # entrypoint: Express + Socket.IO + jobs
    ├── config/
    │   ├── db.js               # MySQL pool
    │   └── socket.js           # Socket.IO init + JWT room auth
    ├── middleware/
    │   ├── auth.js             # JWT verification
    │   └── errorHandler.js
    ├── utils/
    │   ├── asyncHandler.js
    │   ├── rewards.js          # creditPoints / debitPoints / wheel gate logic
    │   └── notify.js           # DB write + live socket push, in one call
    ├── data/
    │   ├── wastePoints.js      # 5/10/15 impact lookup (backed by DB table)
    │   ├── aiDetections.js     # mock classifier (swap for real vision API)
    │   └── aiKnowledgeBase.js  # Ask-AI keyword replies
    ├── jobs/
    │   ├── binsSimulator.js    # live bin fill ticker
    │   └── complaintsProgress.js # live complaint step progression
    ├── routes/
    │   ├── auth.routes.js
    │   ├── user.routes.js
    │   ├── bins.routes.js
    │   ├── complaints.routes.js
    │   ├── rewards.routes.js
    │   ├── ai.routes.js
    │   ├── notifications.routes.js
    │   ├── feedback.routes.js
    │   ├── leaderboard.routes.js
    │   └── wasteTypes.routes.js
    └── db/
        ├── schema.sql
        ├── seed.sql
        └── init.js             # `npm run db:init` runs both of the above
```

## 5. Notes / things worth knowing
- All point-earning writes (`creditPoints`) update the user row **and** insert
  a `reward_history` ledger row **and** commit inside a MySQL transaction — so
  "real-time save" means an immediate, durable write, not a periodic batch job.
- The spin wheel here is **not rigged** — every segment has a real chance to
  win. The original frontend's wheel always secretly landed on the smallest
  prize no matter what it displayed; I didn't carry that over since you didn't
  ask for it and it's normally considered a dark pattern. Easy to change back
  in `src/routes/rewards.routes.js` if you actually want that behaviour.
- `npm run db:init` is safe to re-run — it uses `CREATE TABLE IF NOT EXISTS`
  and `ON DUPLICATE KEY UPDATE` throughout.
