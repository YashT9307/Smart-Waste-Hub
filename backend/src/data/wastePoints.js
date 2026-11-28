const pool = require("../config/db");

// Display category -> row in waste_point_config
const CATEGORY_ALIASES = { Hazardous: "Hazardous Waste" };

/**
 * Environmental-impact point value for a waste category, from the
 * `waste_point_config` table (seeded via src/db/seed.sql).
 * Returns { points, impact } — impact is "Low" | "Medium" | "High".
 * Unknown categories fall back to medium impact so a scan never awards 0.
 */
async function getPointsForCategory(category) {
  const dbCategory = CATEGORY_ALIASES[category] || category;
  const [[row]] = await pool.query("SELECT points, impact_level FROM waste_point_config WHERE category = ?", [dbCategory]);
  if (row) {
    return { points: row.points, impact: row.impact_level.charAt(0).toUpperCase() + row.impact_level.slice(1) };
  }
  return { points: 10, impact: "Medium" };
}

async function getAllCategories() {
  const [rows] = await pool.query(
    "SELECT category, impact_level, points FROM waste_point_config ORDER BY points DESC, category ASC"
  );
  return rows;
}

module.exports = { getPointsForCategory, getAllCategories };
