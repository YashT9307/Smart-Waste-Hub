const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { creditPoints, emitUserUpdate } = require("../utils/rewards");
const { createNotification, emitNotification } = require("../utils/notify");
const { classifyImage, MIN_COVERAGE } = require("../data/aiDetections");
const { getPointsForCategory } = require("../data/wastePoints");
const { getAIReply } = require("../data/aiKnowledgeBase");
const { generate, aiConfigured } = require("../utils/llm");
const { toIso } = require("../utils/time");

const router = express.Router();
router.use(authRequired);

const MAX_SCANS_PER_DAY = 10; // stops endless coin farming
const MAX_IMAGE_CHARS = 8 * 1024 * 1024;

// ai_scans got three new columns (weight / recycled flag / coverage). Added automatically on first use
// so an older database keeps working even if `npm run db:init` was not re-run.
let scanColumnsReady = false;
async function ensureScanColumns() {
  if (scanColumnsReady) return;
  for (const col of ["weight_kg DECIMAL(6,2) NOT NULL DEFAULT 0", "recycled TINYINT(1) NOT NULL DEFAULT 0", "coverage INT NOT NULL DEFAULT 0"]) {
    try {
      await pool.query(`ALTER TABLE ai_scans ADD COLUMN ${col}`);
    } catch {
      /* column already exists */
    }
  }
  scanColumnsReady = true;
}

// POST /api/ai/scan  { image: "data:image/..." }
// 1) the vision model identifies the waste  2) waste must fill > 15% of the photo
// 3) points are given by environmental impact  4) recycled-weight / recycle-rate are updated
router.post(
  "/scan",
  asyncHandler(async (req, res) => {
    const { image } = req.body;
    if (typeof image !== "string" || !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image)) {
      return res.status(400).json({ error: "Please upload an image (JPG, PNG or WEBP) to scan." });
    }
    if (image.length > MAX_IMAGE_CHARS) return res.status(400).json({ error: "Image is too large. Please use a smaller photo." });
    if (!aiConfigured()) {
      return res.status(503).json({ error: "AI scanning is not set up on the server yet. Ask the admin to add AI_VISION_PROVIDER and AI_VISION_API_KEY in the backend .env." });
    }
    await ensureScanColumns();

    const [[{ todayScans }]] = await pool.query(
      "SELECT COUNT(*) AS todayScans FROM ai_scans WHERE user_id = ? AND created_at >= UTC_TIMESTAMP() - INTERVAL 1 DAY",
      [req.user.id]
    );
    if (todayScans >= MAX_SCANS_PER_DAY) {
      return res.status(429).json({ error: `Daily scan limit reached (${MAX_SCANS_PER_DAY}). Come back tomorrow!` });
    }

    const out = await classifyImage(image);
    if (!out.ok) return res.status(out.status).json({ error: out.error });
    const detection = out.detection;

    const { points, impact } = await getPointsForCategory(detection.pointCategory);

    const conn = await pool.getConnection();
    let notif;
    let totals;
    try {
      await conn.beginTransaction();
      // The picture itself is not stored (keeps the database small); only the result is.
      await conn.query(
        `INSERT INTO ai_scans (user_id, detected_type, category, confidence, points_awarded, image_ref, weight_kg, recycled, coverage)
         VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
        [req.user.id, detection.type, detection.category, detection.confidence, points, detection.weightKg, detection.isRecycled ? 1 : 0, detection.coverage]
      );
      if (detection.isRecycled) {
        await conn.query("UPDATE users SET waste_recycled_kg = waste_recycled_kg + ? WHERE id = ?", [detection.weightKg, req.user.id]);
      }
      totals = await creditPoints(conn, req.user.id, points, `AI Scan: ${detection.type}`);
      notif = await createNotification(conn, req.user.id, {
        type: "AI & Tips",
        title: `+${points} Green Coins Earned!`,
        description: `AI detected "${detection.type}" (${detection.category}, ${impact} impact) — +${points} points credited.`,
      });
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    emitNotification(notif);
    await emitUserUpdate(req.user.id);

    const { pointCategory, isRecycled, weightKg, ...shown } = detection;
    res.json({
      result: { ...shown, impact, minCoverage: MIN_COVERAGE, weightKg, recycled: isRecycled },
      pointsAwarded: points,
      totals: { greenCoins: totals.green_coins, ecoPoints: totals.eco_points, wheelPoints: totals.wheel_points },
    });
  })
);

// GET /api/ai/chat/history
router.get(
  "/chat/history",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT sender, message, created_at FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 100",
      [req.user.id]
    );
    res.json({ messages: rows.reverse().map((m) => ({ sender: m.sender, message: m.message, createdAt: toIso(m.created_at) })) });
  })
);

const CHAT_SYSTEM = `You are "SmartWaste AI", the friendly assistant inside the Smart Waste Hub app, which helps citizens of Indian cities with waste management.
Answer ANY question about waste: segregation (green/blue/red bins), recycling, composting, e-waste, plastic, medical and hazardous waste, reducing/reusing, littering, pollution, municipal rules, how to use this app (Ask AI scan, Register Complaint, Nearby Bins, Rewards, Eco Hub).
Give accurate, practical, concise answers (under 150 words). Reply in the same language the user writes in (English, Hindi, Hinglish or Marathi).
Formatting: plain text only. Use "• " for bullet points, "1. " for numbered steps and **bold** for key words. No markdown headings or tables.
If the question is unrelated to waste, environment or this app, politely say you only help with waste and environment topics and suggest what you can help with.
If you are unsure about a local rule, say so and advise contacting the municipal office. Never invent facts.`;

// POST /api/ai/chat  { message }
router.post(
  "/chat",
  asyncHandler(async (req, res) => {
    const message = String(req.body.message || "").trim();
    if (!message) return res.status(400).json({ error: "message is required." });
    if (message.length > 1000) return res.status(400).json({ error: "Message is too long (max 1000 characters)." });

    let reply = null;
    if (aiConfigured()) {
      try {
        const [rows] = await pool.query(
          "SELECT sender, message FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 8",
          [req.user.id]
        );
        const history = rows.reverse().map((m) => ({ role: m.sender === "ai" ? "assistant" : "user", text: String(m.message).slice(0, 800) }));
        reply = (await generate({ system: CHAT_SYSTEM, prompt: message, history, maxTokens: 500 })).trim();
      } catch (err) {
        console.error("[ai/chat] model failed, using built-in answers:", err.message);
      }
    }
    if (!reply) reply = getAIReply(message);

    await pool.query(`INSERT INTO chat_messages (user_id, sender, message) VALUES (?, 'user', ?), (?, 'ai', ?)`, [
      req.user.id,
      message,
      req.user.id,
      reply,
    ]);
    res.json({ reply });
  })
);

module.exports = router;
