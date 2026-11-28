const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

// GET /api/leaderboard — real registered citizens ranked by lifetime eco_points.
router.get(
  "/",
  authRequired,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT id, name, avatar, eco_points FROM users WHERE role = 'user' AND is_active = 1 ORDER BY eco_points DESC, id ASC LIMIT 10"
    );
    res.json({
      leaderboard: rows.map((u) => ({ name: u.name, avatar: u.avatar, points: u.eco_points, isYou: u.id === req.user.id })),
    });
  })
);

module.exports = router;
