const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification, createAdminNotifications, emitNotification } = require("../utils/notify");
const { toIso } = require("../utils/time");

const router = express.Router();
router.use(authRequired);

const FEEDBACK_TYPES = ["Suggestion", "Issue", "Compliment", "Appreciation", "Other"]; // "Compliment" is what the form sends
const MAX_ATTACHMENT_CHARS = 2 * 1024 * 1024;

// GET /api/feedback — the current user's own feedback
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT id, type, category, subject, message, admin_reply, status, created_at FROM feedback WHERE user_id = ? ORDER BY id DESC LIMIT 100",
      [req.user.id]
    );
    res.json({
      feedback: rows.map((f) => ({
        id: f.id,
        type: f.type,
        category: f.category,
        subject: f.subject,
        message: f.message,
        adminReply: f.admin_reply || "",
        status: f.status,
        createdAt: toIso(f.created_at),
      })),
    });
  })
);

// POST /api/feedback  { type, category, subject, message, attachment? }
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const message = String(req.body.message || "").trim();
    const type = FEEDBACK_TYPES.includes(req.body.type) ? req.body.type : "Suggestion";
    const category = req.body.category ? String(req.body.category).slice(0, 60) : null;
    const subject = String(req.body.subject || "").trim().slice(0, 190) || "Feedback";
    const attachment = req.body.attachment || null;

    if (!message) return res.status(400).json({ error: "Please write your feedback before submitting." });
    if (message.length > 2000) return res.status(400).json({ error: "Feedback is too long (max 2000 characters)." });
    if (attachment) {
      if (typeof attachment !== "string" || !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(attachment)) {
        return res.status(400).json({ error: "Attachment must be an image." });
      }
      if (attachment.length > MAX_ATTACHMENT_CHARS) return res.status(400).json({ error: "Attachment is too large (max ~1.5 MB)." });
    }

    const conn = await pool.getConnection();
    let userNotif;
    let adminNotifs = [];
    let feedbackId;
    try {
      await conn.beginTransaction();
      const [result] = await conn.query(
        `INSERT INTO feedback (user_id, type, category, subject, message, attachment, status)
         VALUES (?, ?, ?, ?, ?, ?, 'Under Review')`,
        [req.user.id, type, category, subject, message, attachment]
      );
      feedbackId = result.insertId;
      const [[who]] = await conn.query("SELECT name FROM users WHERE id = ?", [req.user.id]);

      userNotif = await createNotification(conn, req.user.id, {
        type: "System",
        title: "Feedback Submitted",
        description: "Thanks! Our team will review your feedback shortly.",
      });
      adminNotifs = await createAdminNotifications(conn, {
        type: "System",
        title: `New ${type.toLowerCase()} from ${who.name}`,
        description: subject,
      });
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    emitNotification(userNotif);
    emitNotification(adminNotifs);
    res.status(201).json({
      message: "Feedback submitted successfully.",
      feedback: { id: feedbackId, type, category, subject, message, status: "Under Review", adminReply: "", createdAt: new Date().toISOString() },
    });
  })
);

module.exports = router;
