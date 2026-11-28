const express = require("express");
const pool = require("../config/db");
const { authRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { creditPoints, emitUserUpdate } = require("../utils/rewards");
const { createNotification, createAdminNotifications, emitNotification } = require("../utils/notify");
const { safeEmit } = require("../config/socket");
const { STEP_LABELS, loadComplaints, loadComplaint } = require("../utils/complaints");

const router = express.Router();
router.use(authRequired);

const COMPLAINT_REGISTERED_POINTS = 30;
const MAX_POINTED_COMPLAINTS_PER_DAY = 3; // stops people farming coins by spamming complaints
const MAX_PHOTOS = 5;
const MAX_PHOTO_CHARS = 4 * 1024 * 1024; // per photo, as a base64 data URL
const COMPLAINT_TYPES = [
  "Overflowing Bin", "Missed Pickup", "Illegal Dumping", "Broken Bin", "Other",
  "Garbage Burning", "Dead Animal Removal", "Blocked Drain / Sewage Overflow", "Public Toilet Cleanliness",
  "Construction Debris Dumping", "Medical / Biohazard Waste", "Street Not Swept", "Bad Odour / Pollution",
  "Missing / Damaged Dustbin Lid", "Request for New Bin",
];

function genComplaintId() {
  return "CMP" + Math.floor(100000 + Math.random() * 900000);
}

// GET /api/complaints — current user's complaints, newest first
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const complaints = await loadComplaints(pool, { where: "c.user_id = ?", params: [req.user.id] });
    res.json({ complaints });
  })
);

// GET /api/complaints/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const [[owner]] = await pool.query("SELECT user_id FROM complaints WHERE id = ?", [req.params.id]);
    if (!owner || owner.user_id !== req.user.id) return res.status(404).json({ error: "Complaint not found." });
    res.json({ complaint: await loadComplaint(pool, req.params.id) });
  })
);

// POST /api/complaints  { type, category, description, location, lat, lng, photos: [dataUrl,...] }
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const type = String(req.body.type || "").trim();
    const category = String(req.body.category || "").trim();
    const description = String(req.body.description || "").trim();
    const location = req.body.location ? String(req.body.location).trim().slice(0, 255) : null;
    const photos = Array.isArray(req.body.photos) ? req.body.photos : [];

    if (!type || !category) return res.status(400).json({ error: "Complaint type and category are required." });
    if (!COMPLAINT_TYPES.includes(type)) return res.status(400).json({ error: "Unknown complaint type." });
    if (description.length < 10) {
      return res.status(400).json({ error: "Please describe the issue in at least 10 characters." });
    }
    if (description.length > 500) return res.status(400).json({ error: "Description can be at most 500 characters." });
    if (photos.length > MAX_PHOTOS) return res.status(400).json({ error: `You can attach at most ${MAX_PHOTOS} photos.` });
    for (const p of photos) {
      if (typeof p !== "string" || !/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(p)) {
        return res.status(400).json({ error: "Photos must be PNG, JPG, WEBP or GIF images." });
      }
      if (p.length > MAX_PHOTO_CHARS) return res.status(400).json({ error: "One of the photos is too large (max ~3 MB)." });
    }

    let lat = req.body.lat === undefined || req.body.lat === null || req.body.lat === "" ? null : Number(req.body.lat);
    let lng = req.body.lng === undefined || req.body.lng === null || req.body.lng === "" ? null : Number(req.body.lng);
    if (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) lat = null;
    if (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) lng = null;
    if (lat === null || lng === null) {
      lat = null;
      lng = null;
    }

    const conn = await pool.getConnection();
    let id;
    let pointsAwarded = 0;
    let userNotification;
    let adminNotifications = [];
    try {
      await conn.beginTransaction();

      const [[{ todayCount }]] = await conn.query(
        "SELECT COUNT(*) AS todayCount FROM complaints WHERE user_id = ? AND submitted_on >= UTC_TIMESTAMP() - INTERVAL 1 DAY",
        [req.user.id]
      );

      // Collision-safe ID (6 random digits can repeat).
      let inserted = false;
      for (let attempt = 0; attempt < 8 && !inserted; attempt++) {
        id = genComplaintId();
        try {
          await conn.query(
            `INSERT INTO complaints (id, user_id, type, category, location, lat, lng, description, photos, status, priority)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', 'Medium')`,
            [id, req.user.id, type, category, location, lat, lng, description, JSON.stringify(photos)]
          );
          inserted = true;
        } catch (err) {
          if (err.code !== "ER_DUP_ENTRY") throw err;
        }
      }
      if (!inserted) throw new Error("Could not generate a unique complaint ID. Please try again.");

      for (let i = 0; i < STEP_LABELS.length; i++) {
        await conn.query(
          `INSERT INTO complaint_steps (complaint_id, step_order, label, done, done_at, time_label)
           VALUES (?, ?, ?, ?, ${i === 0 ? "UTC_TIMESTAMP()" : "NULL"}, ?)`,
          [id, i, STEP_LABELS[i], i === 0 ? 1 : 0, i === 0 ? "Submitted" : "Pending"]
        );
      }

      if (todayCount < MAX_POINTED_COMPLAINTS_PER_DAY) {
        pointsAwarded = COMPLAINT_REGISTERED_POINTS;
        await creditPoints(conn, req.user.id, pointsAwarded, `Complaint Registered (${id})`);
      }

      const [[reporter]] = await conn.query("SELECT name FROM users WHERE id = ?", [req.user.id]);

      userNotification = await createNotification(conn, req.user.id, {
        type: "Complaints",
        title: "Complaint Submitted",
        description: `Your complaint ${id} has been sent to the municipality office.${
          pointsAwarded ? ` You earned +${pointsAwarded} Green Coins.` : ""
        }`,
        refId: id,
      });

      // Tell every admin — saved in their notification list AND pushed live.
      adminNotifications = await createAdminNotifications(conn, {
        type: "Complaints",
        title: `New complaint ${id}`,
        description: `${reporter.name} reported "${type}"${location ? ` at ${location}` : ""}.`,
        refId: id,
      });

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // ---- after commit: push live updates ----
    emitNotification(userNotification);
    emitNotification(adminNotifications);
    await emitUserUpdate(req.user.id);
    const adminView = await loadComplaint(pool, id, { includeOwner: true });
    safeEmit("admins", "admin:complaint:new", adminView);

    const complaint = await loadComplaint(pool, id);
    res.status(201).json({ complaint, pointsAwarded });
  })
);

module.exports = router;
