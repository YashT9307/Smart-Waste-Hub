const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { toIso } = require("../utils/time");

const router = express.Router();
router.use(authRequired);

// GET /api/notifications
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT id, type, title, description, ref_id, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 200",
      [req.user.id]
    );
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        desc: n.description,
        refId: n.ref_id,
        read: !!n.is_read,
        time: toIso(n.created_at),
      })),
    });
  })
);

// POST /api/notifications/mark-all-read
router.post(
  "/mark-all-read",
  asyncHandler(async (req, res) => {
    await pool.query("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [req.user.id]);
    res.json({ message: "All notifications marked as read." });
  })
);

// POST /api/notifications/:id/read
router.post(
  "/:id/read",
  asyncHandler(async (req, res) => {
    await pool.query("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
    res.json({ message: "Marked as read." });
  })
);

module.exports = router;
