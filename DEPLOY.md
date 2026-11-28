# Smart Waste Hub — GitHub + Deployment guide

## 0. Before you push (IMPORTANT)
- `backend/.env` has your DB password and secrets. It is in `.gitignore`, so it will NOT be pushed. Never remove that line.
- Change `JWT_SECRET` and `ADMIN_PASSWORD` before going live.
- The 4 videos in `frontend/src/assets/videos/` are ~120 MB. GitHub blocks single files over 100 MB
  (`composting.mp4` is 70 MB, OK, but the total repo gets heavy). Options: compress them (HandBrake), or use Git LFS
  (run these **before** your first `git add .`):
  ```
  git lfs install
  git lfs track "*.mp4"
  ```

## 1. Push to GitHub
1. Create an empty repo on github.com (no README), e.g. `smart-waste-hub`.
2. In the project root (the folder that contains both `frontend` and `backend`):
   ```
   git init
   git add .
   git commit -m "Smart Waste Hub: frontend + backend"
   git branch -M main
   git remote add origin https://github.com/<your-username>/smart-waste-hub.git
   git push -u origin main
   ```
3. Later changes: `git add . && git commit -m "message" && git push`.

## 2. Phone OTP + e-mail alerts (no paid service)
- **Phone OTP**: no SMS service. When a citizen taps *Send OTP*, the code appears in a pop-up on the login screen; they enter it and are logged in. Controlled by `SHOW_OTP_POPUP=true` in the backend `.env`.
- **E-mail alerts (free, optional)**: in `backend/.env` set `SMTP_USER=yourname@gmail.com` and `SMTP_PASS=<16-letter Gmail App Password>` (Google Account -> Security -> 2-Step Verification -> App passwords). Restart the backend; complaint/feedback/reward notifications are then also e-mailed. The backend console prints `[EMAIL] sent...` or the exact error.

## 3. Deploy (free-tier friendly)
You need: a MySQL database, the Node backend, and the React frontend.

### a) Database — Aiven MySQL / Railway MySQL / TiDB Cloud (free tiers)
Create a MySQL DB and note host, port, user, password, db name.

### b) Backend — Render.com (Web Service)
- New -> Web Service -> connect your GitHub repo.
- Root Directory: `backend`
- Build command: `npm install`   Start command: `npm start`
- Environment variables (Render -> Environment): copy everything from your `.env`, but set:
  `NODE_ENV=production`, `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME` (from step a),
  `JWT_SECRET=<long random>`, `CLIENT_ORIGIN=https://<your-frontend-url>`, plus the SMTP_ keys (optional) and `SHOW_OTP_POPUP=true`.
- After the first deploy, open Render -> Shell and run once: `npm run db:init` (creates tables + admin account).
- Your API URL will look like `https://smart-waste-hub-api.onrender.com`. Check `<url>/api/health`.
- Free Render services sleep after inactivity (first request is slow). Real-time sockets work normally while awake.

### c) Frontend — Vercel or Netlify
- Import the same GitHub repo. Root Directory: `frontend`. Framework: Vite.
- Build: `npm run build`   Output: `dist`
- Environment variable: `VITE_API_URL=https://<your-backend-url>` (no trailing slash).
- Single-page-app routing: add the rewrite so `/admin`, `/settings` etc. don't 404:
  - Vercel: file `frontend/vercel.json` -> `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`
  - Netlify: file `frontend/public/_redirects` -> `/*  /index.html  200`
  (both files are already included in this project.)
- Go back to Render and set `CLIENT_ORIGIN` to the final frontend URL (CORS + sockets), then redeploy the backend.

### d) Final checklist
- [ ] `<backend>/api/health` returns ok
- [ ] Register/login works, admin login goes to `/admin`
- [ ] Phone login: OTP pop-up appears, entering it logs you in
- [ ] Complaint -> admin sees it live; admin status change -> citizen gets live + email
- [ ] Dark mode + language persist after refresh