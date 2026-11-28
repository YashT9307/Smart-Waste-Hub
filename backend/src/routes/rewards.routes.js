const express = require("express");
const crypto = require("crypto");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { debitPoints, isWheelUnlocked, emitUserUpdate, WHEEL_UNLOCK_THRESHOLD } = require("../utils/rewards");
const { createNotification, emitNotification } = require("../utils/notify");
const { safeEmit } = require("../config/socket");
const { toIso } = require("../utils/time");

const router = express.Router();
router.use(authRequired);

// `weight` is the real probability of each slice (the wheel is NOT rigged — every
// slice, including the biggest prize, can actually be won). The frontend draws
// the wheel from this exact list, so labels and odds can never drift apart.
const WHEEL_SEGMENTS = [
  { label: "₹10", value: 10, weight: 50 },
  { label: "₹20", value: 20, weight: 22 },
  { label: "₹30", value: 30, weight: 13 },
  { label: "₹50", value: 50, weight: 8 },
  { label: "₹75", value: 75, weight: 5 },
  { label: "₹100", value: 100, weight: 2 },
];

// Server-side price list: the browser only sends an item id, never a price.
const REDEEM_CATALOG = {
  "smartbin-20": { title: "SmartBin 20% OFF", cost: 500, coupon: true },
  "plant-tree": { title: "Plant a Tree", cost: 300, coupon: false },
  "voucher-50": { title: "₹50 Gift Voucher", cost: 250, coupon: true },
};

function pickWeightedIndex() {
  const total = WHEEL_SEGMENTS.reduce((s, x) => s + x.weight, 0);
  let r = crypto.randomInt(0, total);
  for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
    r -= WHEEL_SEGMENTS[i].weight;
    if (r < 0) return i;
  }
  return WHEEL_SEGMENTS.length - 1;
}

function wheelState(points) {
  return {
    points,
    threshold: WHEEL_UNLOCK_THRESHOLD,
    unlocked: isWheelUnlocked(points),
    pointsUntilUnlock: Math.max(0, WHEEL_UNLOCK_THRESHOLD - points),
  };
}

function publicSegments() {
  return WHEEL_SEGMENTS.map(({ label, value }) => ({ label, value }));
}

function publicCatalog() {
  return Object.entries(REDEEM_CATALOG).map(([id, i]) => ({ id, title: i.title, cost: i.cost }));
}

// GET /api/rewards/summary
router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const [[user]] = await pool.query(
      "SELECT green_coins, eco_points, wheel_points, level, level_xp, level_max_xp, waste_recycled_kg FROM users WHERE id = ?",
      [req.user.id]
    );
    const [[{ cityRank }]] = await pool.query(
      `SELECT COUNT(*) + 1 AS cityRank FROM users WHERE role = 'user' AND eco_points > ?`,
      [user.eco_points]
    );
    const [[{ cityTotalUsers }]] = await pool.query(`SELECT COUNT(*) AS cityTotalUsers FROM users WHERE role = 'user'`);

    res.json({
      greenCoins: user.green_coins,
      ecoPoints: user.eco_points,
      level: user.level,
      levelXP: user.level_xp,
      levelMaxXP: user.level_max_xp,
      wasteRecycledKg: Number(user.waste_recycled_kg),
      cityRank: Number(cityRank),
      cityTotalUsers: Number(cityTotalUsers),
      wheel: { ...wheelState(user.wheel_points), segments: publicSegments() },
      catalog: publicCatalog(),
    });
  })
);

// GET /api/rewards/history
router.get(
  "/history",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      "SELECT id, description, points, type, status, created_at FROM reward_history WHERE user_id = ? ORDER BY id DESC LIMIT 200",
      [req.user.id]
    );
    res.json({
      history: rows.map((r) => ({
        id: r.id,
        description: r.description,
        points: r.points,
        type: r.type,
        status: r.status,
        createdAt: toIso(r.created_at),
      })),
    });
  })
);

// POST /api/rewards/spin
// HARD RULE: only allowed when wheel_points >= 500. Exactly 500 is deducted per spin
// (surplus carries over), then the wheel stays locked until 500 is reached again.
router.post(
  "/spin",
  asyncHandler(async (req, res) => {
    const conn = await pool.getConnection();
    let prize;
    let prizeIndex;
    let remaining;
    let notif;
    try {
      await conn.beginTransaction();

      const [[user]] = await conn.query("SELECT wheel_points FROM users WHERE id = ? FOR UPDATE", [req.user.id]);

      if (!isWheelUnlocked(user.wheel_points)) {
        await conn.rollback();
        return res.status(400).json({
          error: `The wheel unlocks at ${WHEEL_UNLOCK_THRESHOLD} points. You currently have ${user.wheel_points}.`,
          wheel: wheelState(user.wheel_points),
        });
      }

      prizeIndex = pickWeightedIndex();
      prize = WHEEL_SEGMENTS[prizeIndex];

      await conn.query("UPDATE users SET wheel_points = wheel_points - ? WHERE id = ?", [WHEEL_UNLOCK_THRESHOLD, req.user.id]);
      await conn.query(
        `INSERT INTO spin_history (user_id, prize_label, prize_value, points_used) VALUES (?, ?, ?, ?)`,
        [req.user.id, prize.label, prize.value, WHEEL_UNLOCK_THRESHOLD]
      );
      await conn.query(
        `INSERT INTO reward_history (user_id, description, points, type, status)
         VALUES (?, ?, 0, 'Redeemed', 'Pending')`,
        [req.user.id, `Spin Wheel: Won ${prize.label} (credited within 48 hrs)`]
      );

      notif = await createNotification(conn, req.user.id, {
        type: "Rewards",
        title: `🎉 You won ${prize.label} on the Spin Wheel!`,
        description: `${WHEEL_UNLOCK_THRESHOLD} wheel points used. Your prize will be credited within 48 hours.`,
      });

      const [[updated]] = await conn.query("SELECT wheel_points FROM users WHERE id = ?", [req.user.id]);
      remaining = updated.wheel_points;
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // Held back until the animation would finish on the client, so the live
    // notification doesn't spoil the result — the client reveals it itself.
    setTimeout(() => {
      emitNotification(notif);
      emitUserUpdate(req.user.id);
    }, 4500);
    safeEmit(`user:${req.user.id}`, "rewards:spin-result", { index: prizeIndex });

    res.json({
      index: prizeIndex,
      prize: { label: prize.label, value: prize.value },
      wheel: { ...wheelState(remaining), segments: publicSegments() },
    });
  })
);

// POST /api/rewards/redeem  { itemId }
// The price comes from the server's catalogue — the client can't choose its own cost.
router.post(
  "/redeem",
  asyncHandler(async (req, res) => {
    const item = REDEEM_CATALOG[String(req.body.itemId || "")];
    if (!item) return res.status(400).json({ error: "Unknown reward item." });

    const code = item.coupon ? `SWH-${crypto.randomBytes(3).toString("hex").toUpperCase()}` : null;

    const conn = await pool.getConnection();
    let notif;
    try {
      await conn.beginTransaction();
      await debitPoints(conn, req.user.id, item.cost, `Redeemed: ${item.title}${code ? ` (Code ${code})` : ""}`);
      notif = await createNotification(conn, req.user.id, {
        type: "Rewards",
        title: "Reward Claim Successful",
        description: code
          ? `You redeemed "${item.title}" for ${item.cost} Green Coins. Your code: ${code}`
          : `You redeemed "${item.title}" for ${item.cost} Green Coins. It will be processed within 48 hrs.`,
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
    const [[user]] = await pool.query("SELECT green_coins FROM users WHERE id = ?", [req.user.id]);
    res.json({ message: "Redeemed successfully.", code, greenCoins: user.green_coins, item: { id: req.body.itemId, title: item.title, cost: item.cost } });
  })
);

module.exports = router;
