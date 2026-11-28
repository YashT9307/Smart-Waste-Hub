const express = require("express");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { getAllCategories } = require("../data/wastePoints");

const router = express.Router();

// GET /api/waste-types — the 5/10/15 impact-based point table.
router.get(
  "/",
  authRequired,
  asyncHandler(async (req, res) => {
    const categories = await getAllCategories();
    res.json({ categories });
  })
);

module.exports = router;
