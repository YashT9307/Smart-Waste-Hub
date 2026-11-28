const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { toIso } = require("../utils/time");

const router = express.Router();

function shapeBin(b) {
  return {
    id: b.id,
    name: b.name,
    type: b.type,
    fill: b.fill,
    status: b.status,
    lat: Number(b.lat),
    lng: Number(b.lng),
    updatedAt: toIso(b.updated_at),
  };
}

// GET /api/bins
router.get(
  "/",
  authRequired,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM bins ORDER BY id ASC");
    res.json({ bins: rows.map(shapeBin) });
  })
);

// GET /api/bins/:id
router.get(
  "/:id",
  authRequired,
  asyncHandler(async (req, res) => {
    const [[bin]] = await pool.query("SELECT * FROM bins WHERE id = ?", [req.params.id]);
    if (!bin) return res.status(404).json({ error: "Bin not found." });
    res.json({ bin: shapeBin(bin) });
  })
);

module.exports = router;
