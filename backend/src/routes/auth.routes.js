const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const { rateLimit } = require("../middleware/rateLimit");
const { sendEmail, emailConfigured } = require("../utils/messenger");
const { BOOT_ID } = require("../config/boot");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isProd = process.env.NODE_ENV === "production";

// When true, the OTP is returned to the browser (shown in a pop-up) whenever the e-mail
// service is not configured or the e-mail could not be delivered. Meant for demos / free hosting
// where SMTP is blocked. Turn it off (SHOW_OTP_POPUP=false) once real e-mail works.
const showOtpPopup = () => /^(1|true|yes|on)$/i.test(String(process.env.SHOW_OTP_POPUP || ""));

function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email, boot: BOOT_ID }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    authProvider: u.auth_provider,
    dob: u.dob,
    gender: u.gender,
    address: u.address,
    bio: u.bio,
    location: u.location,
    avatar: u.avatar,
    level: u.level,
    levelXP: u.level_xp,
    levelMaxXP: u.level_max_xp,
    greenCoins: u.green_coins,
    ecoPoints: u.eco_points,
    wheelPoints: u.wheel_points,
    wasteRecycledKg: Number(u.waste_recycled_kg),
    createdAt: u.created_at ? String(u.created_at).replace(" ", "T") + "Z" : null,
  };
}

function cleanPhone(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

// Brute-force protection.
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: (req) => `admin-login:${req.ip}:${String(req.body?.email || "").toLowerCase()}`,
  message: "Too many login attempts. Please wait a few minutes and try again.",
});
const otpSendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  keyFn: (req) => `otp-send:${String(req.body?.email || "").trim().toLowerCase()}`,
  message: "Too many OTP requests for this email. Please wait a few minutes.",
});
const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  keyFn: (req) => `otp-verify:${String(req.body?.email || "").trim().toLowerCase()}`,
  message: "Too many incorrect attempts. Please request a new OTP in a few minutes.",
});

let otpTableReady = false;
async function ensureOtpTable() {
  if (otpTableReady) return;
  await pool.query(`CREATE TABLE IF NOT EXISTS email_otps (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    email       VARCHAR(190) NOT NULL,
    purpose     VARCHAR(10) NOT NULL,
    name        VARCHAR(120) NULL,
    code_hash   VARCHAR(255) NOT NULL,
    expires_at  DATETIME NOT NULL,
    attempts    INT NOT NULL DEFAULT 0,
    consumed    TINYINT(1) NOT NULL DEFAULT 0,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email_otps_email (email)
  ) ENGINE=InnoDB`);
  for (const col of ["phone VARCHAR(20) NULL", "address VARCHAR(255) NULL"]) {
    try {
      await pool.query(`ALTER TABLE email_otps ADD COLUMN ${col}`);
    } catch {
      /* column already exists */
    }
  }
  otpTableReady = true;
}

// ---------------------------------------------------------------
// POST /api/auth/admin/login  { email, password }   (ADMIN ONLY)
// A citizen account can never get in here.
// ---------------------------------------------------------------
router.post(
  "/admin/login",
  adminLoginLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });

    const [[user]] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (!user || !user.password_hash) return res.status(401).json({ error: "Invalid email or password." });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password." });
    if (user.role !== "admin") {
      return res.status(403).json({ error: "This account is not an admin. Only authorised admins can log in here — please use Login as Citizen." });
    }
    if (!user.is_active) return res.status(403).json({ error: "This account has been blocked. Contact support." });

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------------------------------------------------------------
// POST /api/auth/email/send-otp  { email, purpose: "login" | "signup", name? }
// Generates a 6-digit OTP and sends it to that e-mail address (SMTP / Gmail).
// If the e-mail service is not configured (or delivery fails) and SHOW_OTP_POPUP=true,
// the OTP is returned in the response as `devOtp` so the app can show it in a pop-up.
// ---------------------------------------------------------------
router.post(
  "/email/send-otp",
  otpSendLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const purpose = req.body.purpose === "signup" ? "signup" : "login";
    const name = String(req.body.name || "").trim();
    const phone = cleanPhone(req.body.phone);
    const address = String(req.body.address || "").trim();
    if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });

    const popup = showOtpPopup();
    if (!emailConfigured() && !popup) {
      return res.status(503).json({
        error: "E-mail service is not set up on the server yet. Add SMTP_USER and SMTP_PASS in the backend .env and restart.",
      });
    }

    const [[existing]] = await pool.query("SELECT id, role, is_active FROM users WHERE email = ?", [email]);
    if (purpose === "signup") {
      if (!name) return res.status(400).json({ error: "Please enter your full name." });
      if (name.length > 100) return res.status(400).json({ error: "Name is too long." });
      if (phone.length !== 10) return res.status(400).json({ error: "Please enter a valid 10-digit phone number." });
      if (!address) return res.status(400).json({ error: "Please enter your address." });
      if (address.length > 255) return res.status(400).json({ error: "Address is too long (max 255 characters)." });
      if (existing) return res.status(409).json({ error: "An account with this email already exists. Please log in instead." });
      const [phoneTaken] = await pool.query("SELECT id FROM users WHERE phone = ?", [phone]);
      if (phoneTaken.length) return res.status(409).json({ error: "This phone number is already registered with another account." });
    } else {
      if (!existing) return res.status(404).json({ error: "No account found for this email. Please create your account first." });
      if (existing.role === "admin") return res.status(403).json({ error: "This is an admin email. Please use Login as Admin." });
      if (!existing.is_active) return res.status(403).json({ error: "This account has been blocked. Contact support." });
    }

    await ensureOtpTable();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await bcrypt.hash(code, 8);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await pool.query("UPDATE email_otps SET consumed = 1 WHERE email = ? AND consumed = 0", [email]);
    const [ins] = await pool.query(
      "INSERT INTO email_otps (email, purpose, name, phone, address, code_hash, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [email, purpose, purpose === "signup" ? name : null, purpose === "signup" ? phone : null, purpose === "signup" ? address : null, codeHash, expiresAt]
    );

    let delivered = false;
    if (emailConfigured()) {
      const sent = await sendEmail(
        email,
        `${code} is your Smart Waste Hub verification code`,
        `Your one-time verification code is ${code}\n\nIt is valid for 5 minutes. Do not share it with anyone.\nIf you did not ask for this code, you can ignore this e-mail.`
      );
      delivered = sent.ok;
      if (!sent.ok && !popup) {
        await pool.query("UPDATE email_otps SET consumed = 1 WHERE id = ?", [ins.insertId]);
        return res.status(502).json({ error: "Could not send the e-mail right now. Check the address and the server's e-mail settings, then try again." });
      }
    }

    if (!delivered) {
      // Pop-up mode: no e-mail was sent, so hand the OTP to the app to show on screen.
      return res.json({
        message: "E-mail delivery is off. Use the verification code shown on screen.",
        emailSent: false,
        devOtp: code,
      });
    }
    res.json({ message: "OTP sent to your email.", emailSent: true });
  })
);

// ---------------------------------------------------------------
// POST /api/auth/email/verify-otp  { email, otp, purpose }
// Correct OTP -> logs in (purpose "login") or creates the account (purpose "signup").
// ---------------------------------------------------------------
router.post(
  "/email/verify-otp",
  otpVerifyLimiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const otp = String(req.body.otp || "");
    const purpose = req.body.purpose === "signup" ? "signup" : "login";
    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ error: "Enter your email and the 6-digit OTP." });
    }

    await ensureOtpTable();
    const [rows] = await pool.query(
      `SELECT * FROM email_otps WHERE email = ? AND purpose = ? AND consumed = 0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1`,
      [email, purpose]
    );
    const record = rows[0];
    if (!record) return res.status(400).json({ error: "OTP expired or not found. Please request a new one." });
    if (record.attempts >= 5) {
      await pool.query("UPDATE email_otps SET consumed = 1 WHERE id = ?", [record.id]);
      return res.status(400).json({ error: "Too many wrong attempts. Please request a new OTP." });
    }

    const valid = await bcrypt.compare(otp, record.code_hash);
    if (!valid) {
      await pool.query("UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?", [record.id]);
      return res.status(400).json({ error: "Incorrect OTP." });
    }
    await pool.query("UPDATE email_otps SET consumed = 1 WHERE id = ?", [record.id]);

    let [[user]] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (purpose === "signup") {
      if (user) return res.status(409).json({ error: "An account with this email already exists. Please log in instead." });
      const displayName = record.name || email.split("@")[0];
      const [result] = await pool.query(
        `INSERT INTO users (name, email, phone, auth_provider, address, avatar) VALUES (?, ?, ?, 'local', ?, ?)`,
        [displayName, email, record.phone || null, record.address || "", `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(displayName)}`]
      );
      [[user]] = await pool.query("SELECT * FROM users WHERE id = ?", [result.insertId]);
      sendEmail(email, "Welcome to Smart Waste Hub", `Hi ${displayName},\n\nYour account is ready. Report waste problems, scan waste with AI and earn Green Coins for every eco-friendly action.\n\nThank you for helping keep our city clean!`);
    } else {
      if (!user) return res.status(404).json({ error: "No account found for this email." });
      if (user.role === "admin") return res.status(403).json({ error: "This is an admin email. Please use Login as Admin." });
      if (!user.is_active) return res.status(403).json({ error: "This account has been blocked. Contact support." });
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

// ---------------------------------------------------------------
// POST /api/auth/google  { idToken }
// Verifies a real Google ID token. Requires GOOGLE_CLIENT_ID in .env.
// ---------------------------------------------------------------
router.post(
  "/google",
  asyncHandler(async (req, res) => {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        error: "Google sign-in isn't configured yet. Add GOOGLE_CLIENT_ID to your .env to enable it.",
      });
    }
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: "idToken is required." });

    const { OAuth2Client } = require("google-auth-library");
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    let payload;
    try {
      const ticket = await client.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
      payload = ticket.getPayload();
    } catch {
      return res.status(401).json({ error: "Google sign-in failed. Please try again." });
    }
    if (!payload?.email || payload.email_verified === false) {
      return res.status(401).json({ error: "Your Google email is not verified." });
    }

    const email = payload.email.toLowerCase();
    let [[user]] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    if (user && user.role === "admin") {
      return res.status(403).json({ error: "Admin accounts must sign in with email and password." });
    }
    if (user && !user.is_active) return res.status(403).json({ error: "This account has been blocked. Contact support." });
    if (!user) {
      const [result] = await pool.query(
        `INSERT INTO users (name, email, auth_provider, address, avatar) VALUES (?, ?, 'google', '', ?)`,
        [payload.name || email, email, payload.picture || null]
      );
      [[user]] = await pool.query("SELECT * FROM users WHERE id = ?", [result.insertId]);
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

module.exports = { router, publicUser, EMAIL_RE, cleanPhone };