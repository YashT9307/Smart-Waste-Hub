# Smart Waste Hub — Web App

React + Vite + Tailwind web app replicating the Smart Waste Hub design (landing page,
login, dashboard, AI assistant, complaints, nearby bins, rewards, eco hub, feedback,
notifications, settings/profile, logout).

## 🚀 Run it locally

You need **Node.js 18+** installed. Then:

```bash
cd smart-waste-hub
npm install
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`).

To build for production:

```bash
npm run build
npm run build
```

## 📁 Folder Structure

```
smart-waste-hub/
├── index.html                 # HTML entry point
├── package.json
├── vite.config.js
├── tailwind.config.js         # brand green theme (colors, fonts)
├── postcss.config.js
└── src/
    ├── main.jsx                # React root, wraps app in Router + AppProvider
    ├── App.jsx                 # All page routes
    ├── index.css                # Tailwind + shared utility classes (.btn-primary, .card, etc.)
    │
    ├── context/
    │   └── AppContext.jsx       # Global state: user, bins, complaints, rewards,
    │                            # notifications + "real-time" simulation (intervals)
    │                            # + localStorage persistence
    │
    ├── data/
    │   └── mockData.js          # Seed/demo data (bins, tutorials, leaderboard, AI FAQ)
    │
    ├── components/
    │   ├── Sidebar.jsx          # Left nav (matches dashboard screenshots)
    │   ├── Topbar.jsx           # Search / location / notifications / profile bar
    │   └── DashboardLayout.jsx  # Wraps every logged-in page (auth guard)
    │
    └── pages/
        ├── Landing.jsx          # Public homepage
        ├── Login.jsx            # Sign in screen
        ├── Dashboard.jsx        # Home dashboard after login
        ├── AskAI.jsx            # AI chat assistant + image upload
        ├── AIResult.jsx         # AI waste-detection result screen
        ├── ReportWaste.jsx      # Register Complaint form
        ├── NearbyBins.jsx       # Nearby bins list + map + live fill levels
        ├── Complaints.jsx       # Complaint tracking/status timeline
        ├── Rewards.jsx          # Rewards dashboard, badges, leaderboard
        ├── RewardsHistory.jsx   # Full rewards/points transaction history
        ├── EcoHub.jsx           # Tutorials, articles, community activities
        ├── Feedback.jsx         # Feedback & suggestions form
        ├── Notifications.jsx    # Notification center with filters
        ├── Settings.jsx         # Account settings
        ├── Profile.jsx          # Edit profile
        └── Logout.jsx           # Logout confirmation
```

## ⚙️ How "real-time" works right now

This build ships as a **frontend-only demo** so you can copy-paste and run it
immediately without setting up a server. To feel "live" it:

- Persists all state (user, bins, complaints, rewards, notifications) to
  **localStorage**, so refreshing the page keeps your data.
- Uses `setInterval` inside `AppContext.jsx` to:
  - slowly increase bin fill % every 15s (simulates sensor updates)
  - auto-advance a submitted complaint's status every 45s and push a
    notification when resolved
- The AI Assistant chat and AI image-scan give instant canned responses from
  `data/mockData.js`'s small keyword-based knowledge base.

## 🔌 Making it truly real-time / production-ready

To connect this to a **real backend** (so multiple users see the same live data):

1. **Backend API** (Node/Express, Django, or similar) with endpoints for
   auth, complaints, bins, rewards, notifications.
2. **Database** (PostgreSQL/MongoDB) to store users, complaints, bin sensor data.
3. **Real-time layer**: Socket.io or Firebase Realtime Database/Firestore —
   replace the `setInterval` simulation in `AppContext.jsx` with actual
   socket listeners (`socket.on('bin:update', ...)`, `socket.on('complaint:update', ...)`).
4. **Real AI detection**: connect the image upload in `AskAI.jsx` to a
   vision model API (e.g. a hosted classification model) instead of the
   random mock result in `AIResult.jsx`.
5. **Real maps**: swap the placeholder map divs in `NearbyBins.jsx` /
   `ReportWaste.jsx` for Google Maps / Mapbox using real bin GPS coordinates.
6. **Auth**: replace the demo `login()` in `Login.jsx` with real
   email/password or Google OAuth calls to your backend.

## 🎨 Theme

Colors and fonts are centralized in `tailwind.config.js` under the `brand`
palette (green) and `Poppins` font — matching the original design system.
Change them there to re-theme the whole app in one place.
