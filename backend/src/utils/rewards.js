const pool = require("../config/db");
const { safeEmit } = require("../config/socket");

const WHEEL_UNLOCK_THRESHOLD = 500;

// Lifetime eco_points -> level. `max` is where the next level starts.
const LEVELS = [
  { name: "Eco Beginner", min: 0, max: 500 },
  { name: "Eco Explorer", min: 500, max: 1500 },
  { name: "Eco Warrior", min: 1500, max: 3500 },
  { name: "Eco Champion", min: 3500, max: 7500 },
  { name: "Eco Legend", min: 7500, max: 15000 },
];

function levelFor(ecoPoints) {
  const lvl = [...LEVELS].reverse().find((l) => ecoPoints >= l.min) || LEVELS[0];
  return { name: lvl.name, xp: ecoPoints - lvl.min, maxXp: lvl.max - lvl.min };
}

async function recalcLevel(conn, userId) {
  const [[u]] = await conn.query("SELECT eco_points FROM users WHERE id = ?", [userId]);
  const lvl = levelFor(u.eco_points);
  await conn.query("UPDATE users SET level = ?, level_xp = ?, level_max_xp = ? WHERE id = ?", [
    lvl.name,
    lvl.xp,
    lvl.maxXp,
    userId,
  ]);
}

/**
 * Credits points inside the caller's transaction:
 *  - green_coins (spendable) + eco_points (lifetime rank) + wheel_points (spin gate)
 *  - immutable ledger row in reward_history
 *  - level recalculated from lifetime points
 * Returns the user's updated totals.
 */
async function creditPoints(conn, userId, points, description) {
  if (points > 0) {
    await conn.query(
      `UPDATE users
         SET green_coins  = green_coins + ?,
             eco_points   = eco_points + ?,
             wheel_points = wheel_points + ?
       WHERE id = ?`,
      [points, points, points, userId]
    );
    await recalcLevel(conn, userId);
  }

  await conn.query(
    `INSERT INTO reward_history (user_id, description, points, type, status)
     VALUES (?, ?, ?, 'Earned', 'Completed')`,
    [userId, description, points]
  );

  const [[user]] = await conn.query(
    `SELECT green_coins, eco_points, wheel_points, level, level_xp, level_max_xp FROM users WHERE id = ?`,
    [userId]
  );
  return user;
}

/** Deducts Green Coins (redemptions). Throws a 400 if the balance is too low. */
async function debitPoints(conn, userId, points, description) {
  const [[user]] = await conn.query(`SELECT green_coins FROM users WHERE id = ? FOR UPDATE`, [userId]);
  if (!user || user.green_coins < points) {
    const err = new Error("Not enough Green Coins for this redemption.");
    err.status = 400;
    throw err;
  }

  await conn.query(`UPDATE users SET green_coins = green_coins - ? WHERE id = ?`, [points, userId]);
  await conn.query(
    `INSERT INTO reward_history (user_id, description, points, type, status)
     VALUES (?, ?, ?, 'Redeemed', 'Completed')`,
    [userId, description, -points]
  );
}

function isWheelUnlocked(wheelPoints) {
  return wheelPoints >= WHEEL_UNLOCK_THRESHOLD;
}

/**
 * Recycling numbers for the dashboard, calculated from the user's AI scans:
 *  - wasteScannedKg   = estimated weight of everything scanned
 *  - wasteRecycledKg  = weight of the scans that are recyclable / compostable (kept in users.waste_recycled_kg)
 *  - recycledRate     = recycled / scanned x 100  (0 when nothing has been scanned yet)
 */
async function getRecycleStats(db, userId) {
  let scanned = 0;
  let recycledFromScans = 0;
  let scans = 0;
  try {
    const [[row]] = await db.query(
      "SELECT COUNT(*) AS scans, COALESCE(SUM(weight_kg),0) AS scanned, COALESCE(SUM(CASE WHEN recycled = 1 THEN weight_kg ELSE 0 END),0) AS recycled FROM ai_scans WHERE user_id = ?",
      [userId]
    );
    scans = Number(row.scans);
    scanned = Number(row.scanned);
    recycledFromScans = Number(row.recycled);
  } catch {
    /* columns not added yet (older database) -> zeros */
  }
  const [[u]] = await db.query("SELECT waste_recycled_kg FROM users WHERE id = ?", [userId]);
  const recycledKg = Number(u?.waste_recycled_kg || 0);
  const rate = scanned > 0 ? Math.round((recycledFromScans / scanned) * 100) : 0;
  return {
    scans,
    wasteScannedKg: Math.round(scanned * 100) / 100,
    wasteRecycledKg: Math.round(recycledKg * 100) / 100,
    recycledRate: Math.min(100, Math.max(0, rate)),
  };
}

/** Pushes the user's fresh point totals to their open tabs (call AFTER commit). */
async function emitUserUpdate(userId) {
  try {
    const [[u]] = await pool.query(
      `SELECT green_coins, eco_points, wheel_points, level, level_xp, level_max_xp, waste_recycled_kg FROM users WHERE id = ?`,
      [userId]
    );
    if (!u) return;
    safeEmit(`user:${userId}`, "user:update", {
      greenCoins: u.green_coins,
      ecoPoints: u.eco_points,
      wheelPoints: u.wheel_points,
      level: u.level,
      levelXP: u.level_xp,
      levelMaxXP: u.level_max_xp,
      wasteRecycledKg: Number(u.waste_recycled_kg),
    });
  } catch (err) {
    console.error("[emitUserUpdate]", err.message);
  }
}

module.exports = {
  creditPoints,
  debitPoints,
  isWheelUnlocked,
  emitUserUpdate,
  getRecycleStats,
  levelFor,
  WHEEL_UNLOCK_THRESHOLD,
};
