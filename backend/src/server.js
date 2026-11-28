require("dotenv").config();

// ---- Fail fast on a missing / weak secret instead of running insecurely ----
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error("FATAL: JWT_SECRET is missing or too short (min 16 chars). Set it in .env — see .env.example.");
  process.exit(1);
}

const express = require("express");
const cors = require("cors");
const http = require("http");
const { initSocket } = require("./config/socket");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { startBinsSimulator } = require("./jobs/binsSimulator");

const app = express();
const server = http.createServer(app);
app.disable("x-powered-by");

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins, credentials: true }));
// Complaint photos / profile pictures / scans arrive as base64 data URLs.
app.use(express.json({ limit: "30mb" }));

// ---- Routes ----
const { router: authRoutes } = require("./routes/auth.routes");
app.use("/api/auth", authRoutes);
app.use("/api/user", require("./routes/user.routes"));
app.use("/api/bins", require("./routes/bins.routes"));
app.use("/api/complaints", require("./routes/complaints.routes"));
app.use("/api/rewards", require("./routes/rewards.routes"));
app.use("/api/ai", require("./routes/ai.routes"));
app.use("/api/notifications", require("./routes/notifications.routes"));
app.use("/api/feedback", require("./routes/feedback.routes"));
app.use("/api/leaderboard", require("./routes/leaderboard.routes"));
app.use("/api/waste-types", require("./routes/wasteTypes.routes"));
app.use("/api/news", require("./routes/news.routes"));
app.use("/api/admin", require("./routes/admin.routes"));

app.get("/api/health", (req, res) => res.json({ status: "ok", boot: require("./config/boot").BOOT_ID, time: new Date().toISOString() }));

app.use(notFound);
app.use(errorHandler);

// ---- Socket.IO (real-time layer) ----
initSocket(server, allowedOrigins);

// ---- Background job (simulated bin sensors) ----
startBinsSimulator();

// Friendly start-up check: tell the user exactly what is wrong instead of failing later.
require("./config/db")
  .query("SELECT COUNT(*) AS n FROM users")
  .then(() => console.log("Database connection OK."))
  .catch((err) => {
    console.error("\n!!! DATABASE PROBLEM:", err.code || err.message);
    if (err.code === "ER_BAD_DB_ERROR" || err.code === "ER_NO_SUCH_TABLE") console.error("    Run:  npm run db:init   (creates the database and tables)");
    else if (err.code === "ECONNREFUSED") console.error("    MySQL is not running. Start it and restart this server.");
    else if (err.code === "ER_ACCESS_DENIED_ERROR") console.error("    Wrong DB_USER / DB_PASSWORD in .env");
    console.error("");
  });

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Smart Waste Hub backend running on http://localhost:${PORT}`);
  console.log(`Allowed frontend origin(s): ${allowedOrigins.join(", ")}`);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") console.error(`Port ${PORT} is already in use. Change PORT in .env or stop the other process.`);
  else console.error("Server error:", err);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => console.error("[unhandledRejection]", reason));
