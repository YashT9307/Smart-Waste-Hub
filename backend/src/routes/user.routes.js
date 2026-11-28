const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { publicUser, cleanPhone } = require("./auth.routes");
const { getRecycleStats } = require("../utils/rewards");

const router = express.Router();
router.use(authRequired);

// GET /api/user/me
router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const [[user]] = await pool.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: publicUser(user) });
  })
);

// GET /api/user/stats — recycled weight + total recycled rate (from the user's AI scans)
router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    res.json(await getRecycleStats(pool, req.user.id));
  })
);

// PUT /api/user/me  { name, phone, dob, gender, address, bio, avatar, location }
// (email is intentionally NOT editable — it is the account identity.)
const TEXT_LIMITS = { name: 100, dob: 40, gender: 20, address: 255, bio: 255, location: 190 };
const MAX_AVATAR_CHARS = 3 * 1024 * 1024; // ~2.2 MB image once base64-decoded

router.put(
  "/me",
  asyncHandler(async (req, res) => {
    const updates = {};

    for (const [key, max] of Object.entries(TEXT_LIMITS)) {
      if (req.body[key] === undefined) continue;
      const value = String(req.body[key] ?? "").trim();
      if (value.length > max) return res.status(400).json({ error: `${key} is too long (max ${max} characters).` });
      updates[key] = value;
    }
    if (updates.name !== undefined && !updates.name) {
      return res.status(400).json({ error: "Name cannot be empty." });
    }

    if (req.body.phone !== undefined) {
      const phone = req.body.phone ? cleanPhone(req.body.phone) : null;
      if (phone && phone.length !== 10) return res.status(400).json({ error: "Phone number must be 10 digits." });
      if (phone) {
        const [taken] = await pool.query("SELECT id FROM users WHERE phone = ? AND id <> ?", [phone, req.user.id]);
        if (taken.length) return res.status(409).json({ error: "This phone number is already used by another account." });
      }
      updates.phone = phone;
    }

    if (req.body.avatar !== undefined) {
      const avatar = req.body.avatar;
      if (avatar && typeof avatar === "string") {
        const isDataImage = /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(avatar);
        const isHttp = /^https?:\/\//i.test(avatar);
        if (!isDataImage && !isHttp) return res.status(400).json({ error: "Invalid avatar image." });
        if (avatar.length > MAX_AVATAR_CHARS) return res.status(400).json({ error: "Profile photo is too large (max ~2 MB)." });
        updates.avatar = avatar;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No editable fields provided." });
    }

    const cols = Object.keys(updates);
    await pool.query(`UPDATE users SET ${cols.map((k) => `\`${k}\` = ?`).join(", ")} WHERE id = ?`, [
      ...cols.map((k) => updates[k]),
      req.user.id,
    ]);

    const [[user]] = await pool.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    res.json({ user: publicUser(user), message: "Profile updated successfully." });
  })
);

// PUT /api/user/password  { currentPassword?, newPassword }
// Accounts created via phone/Google have no password yet, so currentPassword is only
// required when one already exists.
router.put(
  "/password",
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters." });
    }
    const [[user]] = await pool.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
    if (user.password_hash) {
      const ok = await bcrypt.compare(String(currentPassword || ""), user.password_hash);
      if (!ok) return res.status(400).json({ error: "Current password is incorrect." });
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, req.user.id]);
    res.json({ message: "Password updated successfully." });
  })
);

module.exports = router;
