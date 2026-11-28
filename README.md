# Smart Waste Hub — Full Stack (User App + Admin Panel, Real-Time)

A civic waste management platform where citizens can scan waste with AI, report complaints, track smart bins and earn Green Coins, while admins manage everything from a live dashboard.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| Database | MySQL |
| Real-time | Socket.IO |
| AI | Vision AI API for waste scan and Ask AI chat |
| News | Google News RSS (Eco Hub) |
| Deployment | Vercel (frontend), Render / Railway (backend) |

## Project Structure

```
.
├── frontend/       # React + Vite frontend (port 5173)
├── backend/        # Node/Express + MySQL + Socket.IO (port 5000)
├── DEPLOY.md       # GitHub + deployment steps
├── setup.bat / setup.sh    # One-time setup scripts
└── start.bat / start.sh    # Start both apps
```

## Easiest Way (Windows)

Double-click `setup.bat` once, then use `start.bat` every time after that.

## Manual Setup

1. **Start MySQL** (XAMPP / MySQL Server). In `backend/.env`, set `DB_USER` and `DB_PASSWORD` to match your MySQL setup.

2. **Backend**

   ```bash
   cd backend
   npm install
   npm run db:init      # creates tables, demo bins and the ADMIN account (safe to run again)
   npm run dev          # or: npm start
   ```

3. **Frontend** (in a new terminal)

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Open your browser at http://localhost:5173

## Environment Variables

Copy each `.env.example` file to `.env` and fill in the values.

**Backend (`backend/.env`)**

| Variable | Purpose |
|---|---|
| `PORT` | Backend port (default 5000) |
| `DB_USER` / `DB_PASSWORD` | Your MySQL credentials |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Admin login (use a strong password before going live) |
| `AI_VISION_PROVIDER` / `AI_VISION_API_KEY` | AI waste scan and Ask AI chat (see `.env.example` for the supported provider names) |
| `SMTP_USER` / `SMTP_PASS` | Email alerts (optional, Gmail App Password) |
| `GOOGLE_CLIENT_ID` | Only if you enable real Google login |

**Frontend (`frontend/.env`)**

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend URL (for example `http://localhost:5000`) |

## AI Features

### AI Waste Scan

- Users upload a photo of waste and the backend sends it to the configured vision AI.
- The AI identifies the **waste type**.
- The waste must cover **more than 15%** of the photo. Otherwise the scan is **rejected**, which stops random or empty photos from earning rewards.
- After every successful scan, **Green Coins**, **Eco points**, **recycled kg** and the **Total Recycled Rate** are updated.
- New scan columns are created by `npm run db:init`. They are also added automatically on the first scan.

**Setup**

1. Get an API key from your AI provider (a free Gemini key works).
2. Set `AI_VISION_PROVIDER` and `AI_VISION_API_KEY` in `backend/.env`, following the format in `.env.example`.
3. Restart the backend.

### Ask AI Chat

- Users can ask any waste-related question, such as segregation, recycling or disposal.
- It uses the same AI key as the scan.
- If the AI is unavailable, built-in answers are used as a fallback.

## Features

**Citizens**
- Submit complaints and track their status live
- AI waste scan with Green Coins and Eco points
- Ask AI chat
- Eco Hub: live waste-management news and a full list of upcoming activities (View All)
- Live smart bin information
- Notifications (live + saved)
- Languages: English / हिन्दी / मराठी
- Dark mode

**Admin Panel**
- Pages: Dashboard, Complaints, Citizens, Feedback, Smart Bins, Notifications
- Instant live notification when a user submits a complaint
- Change complaint status, priority and note; the user is notified instantly
- *Delete User* on the Citizens page (the person can register again afterwards)
- Full Smart Bins management: add one or many, edit and remove, and citizens see the changes live
- Gradient sidebar, hero banner, icon stat cards, status ring chart, dark mode and language support

## Admin Login

- Sign in from the normal login page using `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env`.
- **Change the admin password before going live**, then run `npm run db:init` again.
- The admin is automatically redirected to `/admin`.

## How Real-Time Works

Socket.IO is used. Every user has a private room, and admins have a separate room. Notifications are saved in MySQL and also pushed live, so no page refresh is needed.

## Languages and Dark Mode

- Switch the language from Settings or the top bar. The whole app (user + admin) changes together. To add a new line of text, add an entry in `frontend/src/i18n/translations.js`.
- Dark mode can be toggled in Settings (and the top bar). It stays on across pages and after refresh until the user turns it off.

## Phone OTP and Email

- SMS was removed because it is a paid service. When a user logs in with a phone number, the OTP is shown in a popup on screen and the user enters it to log in.
- For email alerts, fill `SMTP_USER` / `SMTP_PASS` (Gmail App Password) in `backend/.env`. This is optional.

## Important Notes

- **Phone OTP:** The OTP is shown in a popup, not sent by SMS. Anyone who knows a person's phone number could request their OTP. This is fine for a college demo, but real production use needs an SMS provider.
- **Google login** was removed (earlier versions used fake accounts). Real Google login needs a `GOOGLE_CLIENT_ID`.
- **Secrets:** Never commit `.env` files. Use `.env.example` to see which variables are required.
- After pulling the latest version, run `npm run db:init` once more (safe to repeat).

## Deployment

See `DEPLOY.md` for the GitHub and deployment steps.