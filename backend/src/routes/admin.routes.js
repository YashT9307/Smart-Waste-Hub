const express = require("express");
const pool = require("../config/db");
const { authRequired, adminRequired } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { createNotification, emitNotification } = require("../utils/notify");
const { safeEmit, getIO } = require("../config/socket");
const { toIso } = require("../utils/time");
const { STATUSES, PRIORITIES, loadComplaints, loadComplaint, applyStatus } = require("../utils/complaints");

const router = express.Router();
router.use(authRequired, adminRequired);

const FEEDBACK_STATUSES = ["Under Review", "In Progress", "Resolved", "Dismissed"];

// What the citizen reads when the admin changes their complaint.
const STATUS_MESSAGES = {
  Submitted: "has been received.",
  Accepted: "has been accepted by the municipality office.",
  "In Progress": "is now in progress — our team is working on it.",
  Resolved: "has been resolved. Thank you for helping keep the city clean!",
  Rejected: "could not be accepted. Please check the admin note for details.",
};

// ---------------------------------------------------------------
// GET /api/admin/stats — numbers for the dashboard cards + charts
// ---------------------------------------------------------------
router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const [byStatus] = await pool.query("SELECT status, COUNT(*) AS n FROM complaints GROUP BY status");
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    for (const r of byStatus) counts[r.status] = Number(r.n);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    const [[{ todayCount }]] = await pool.query(
      "SELECT COUNT(*) AS todayCount FROM complaints WHERE submitted_on >= UTC_DATE()"
    );
    const [[{ users }]] = await pool.query("SELECT COUNT(*) AS users FROM users WHERE role = 'user'");
    const [[{ pendingFeedback }]] = await pool.query(
      "SELECT COUNT(*) AS pendingFeedback FROM feedback WHERE status = 'Under Review'"
    );
    const [[{ fullBins }]] = await pool.query("SELECT COUNT(*) AS fullBins FROM bins WHERE fill >= 95");
    const [[{ totalBins }]] = await pool.query("SELECT COUNT(*) AS totalBins FROM bins");
    const [[{ highPriorityOpen }]] = await pool.query(
      "SELECT COUNT(*) AS highPriorityOpen FROM complaints WHERE priority IN ('High','Critical') AND status NOT IN ('Resolved','Rejected')"
    );

    const [daily] = await pool.query(
      `SELECT DATE(submitted_on) AS d, COUNT(*) AS n FROM complaints
        WHERE submitted_on >= UTC_DATE() - INTERVAL 6 DAY GROUP BY DATE(submitted_on)`
    );
    const dailyMap = new Map(daily.map((r) => [String(r.d).slice(0, 10), Number(r.n)]));
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      last7Days.push({ date: day, count: dailyMap.get(day) || 0 });
    }

    const [byType] = await pool.query("SELECT type, COUNT(*) AS n FROM complaints GROUP BY type ORDER BY n DESC");

    res.json({
      total,
      today: Number(todayCount),
      open: counts.Submitted + counts.Accepted + counts["In Progress"],
      byStatus: counts,
      users: Number(users),
      pendingFeedback: Number(pendingFeedback),
      fullBins: Number(fullBins),
      totalBins: Number(totalBins),
      highPriorityOpen: Number(highPriorityOpen),
      last7Days,
      byType: byType.map((r) => ({ type: r.type, count: Number(r.n) })),
    });
  })
);

// ---------------------------------------------------------------
// GET /api/admin/complaints?status=&priority=&q=&page=&limit=
// ---------------------------------------------------------------
router.get(
  "/complaints",
  asyncHandler(async (req, res) => {
    const where = ["1=1"];
    const params = [];
    const { status, priority, q } = req.query;

    if (status && status !== "All") {
      if (!STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status filter." });
      where.push("c.status = ?");
      params.push(status);
    }
    if (priority && priority !== "All") {
      if (!PRIORITIES.includes(priority)) return res.status(400).json({ error: "Unknown priority filter." });
      where.push("c.priority = ?");
      params.push(priority);
    }
    if (q && String(q).trim()) {
      const like = `%${String(q).trim().replace(/[%_]/g, "\\$&")}%`;
      where.push("(c.id LIKE ? OR c.type LIKE ? OR c.location LIKE ? OR c.description LIKE ? OR u.name LIKE ? OR u.email LIKE ?)");
      params.push(like, like, like, like, like, like);
    }

    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const whereSql = where.join(" AND ");

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM complaints c JOIN users u ON u.id = c.user_id WHERE ${whereSql}`,
      params
    );
    const complaints = await loadComplaints(pool, {
      where: whereSql,
      params,
      includeOwner: true,
      limit,
      offset: (page - 1) * limit,
    });
    res.json({ complaints, total: Number(total), page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

// GET /api/admin/complaints/:id
router.get(
  "/complaints/:id",
  asyncHandler(async (req, res) => {
    const complaint = await loadComplaint(pool, req.params.id, { includeOwner: true });
    if (!complaint) return res.status(404).json({ error: "Complaint not found." });
    res.json({ complaint });
  })
);

// ---------------------------------------------------------------
// PATCH /api/admin/complaints/:id  { status?, priority?, adminNote? }
// Updates the complaint, then notifies the citizen (saved + live).
// ---------------------------------------------------------------
router.patch(
  "/complaints/:id",
  asyncHandler(async (req, res) => {
    const { status, priority } = req.body;
    const adminNote = req.body.adminNote === undefined ? undefined : String(req.body.adminNote).trim().slice(0, 1000);

    if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status." });
    if (priority !== undefined && !PRIORITIES.includes(priority)) return res.status(400).json({ error: "Unknown priority." });
    if (status === undefined && priority === undefined && adminNote === undefined) {
      return res.status(400).json({ error: "Nothing to update." });
    }

    const conn = await pool.getConnection();
    let userNotification = null;
    let ownerId;
    try {
      await conn.beginTransaction();

      const [[current]] = await conn.query("SELECT id, user_id, status, priority, admin_note FROM complaints WHERE id = ? FOR UPDATE", [
        req.params.id,
      ]);
      if (!current) {
        await conn.rollback();
        return res.status(404).json({ error: "Complaint not found." });
      }
      ownerId = current.user_id;

      const statusChanged = status !== undefined && status !== current.status;
      const noteChanged = adminNote !== undefined && adminNote !== (current.admin_note || "");

      if (priority !== undefined && priority !== current.priority) {
        await conn.query("UPDATE complaints SET priority = ? WHERE id = ?", [priority, current.id]);
      }
      if (adminNote !== undefined) {
        await conn.query("UPDATE complaints SET admin_note = ? WHERE id = ?", [adminNote || null, current.id]);
      }
      if (statusChanged) await applyStatus(conn, current.id, status);

      if (statusChanged || noteChanged) {
        const newStatus = statusChanged ? status : current.status;
        const noteText = adminNote ? ` Note from office: "${adminNote}"` : "";
        userNotification = await createNotification(conn, ownerId, {
          type: "Complaints",
          title: statusChanged ? `Complaint ${current.id} — ${newStatus}` : `Update on complaint ${current.id}`,
          description: statusChanged
            ? `Your complaint ${current.id} ${STATUS_MESSAGES[newStatus]}${noteText}`
            : `The office added a note to your complaint ${current.id}.${noteText}`,
          refId: current.id,
        });
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    if (userNotification) emitNotification(userNotification);

    const forUser = await loadComplaint(pool, req.params.id);
    const forAdmin = await loadComplaint(pool, req.params.id, { includeOwner: true });
    safeEmit(`user:${ownerId}`, "complaint:update", forUser);
    safeEmit("admins", "admin:complaint:updated", forAdmin);

    res.json({ complaint: forAdmin });
  })
);

// ---------------------------------------------------------------
// GET /api/admin/users — citizens with their activity counts
// ---------------------------------------------------------------
router.get(
  "/users",
  asyncHandler(async (req, res) => {
    const q = req.query.q && String(req.query.q).trim();
    const params = [];
    let where = "u.role = 'user'";
    if (q) {
      const like = `%${q.replace(/[%_]/g, "\\$&")}%`;
      where += " AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)";
      params.push(like, like, like);
    }
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.phone, u.avatar, u.is_active, u.eco_points, u.green_coins, u.level, u.created_at,
              (SELECT COUNT(*) FROM complaints c WHERE c.user_id = u.id) AS complaints
         FROM users u WHERE ${where} ORDER BY u.created_at DESC LIMIT 500`,
      params
    );
    res.json({
      users: rows.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        avatar: u.avatar,
        isActive: !!u.is_active,
        ecoPoints: u.eco_points,
        greenCoins: u.green_coins,
        level: u.level,
        complaints: Number(u.complaints),
        joinedOn: toIso(u.created_at),
      })),
    });
  })
);

// PATCH /api/admin/users/:id  { isActive }  — block / unblock a citizen
router.patch(
  "/users/:id",
  asyncHandler(async (req, res) => {
    if (typeof req.body.isActive !== "boolean") return res.status(400).json({ error: "isActive (true/false) is required." });
    const [[target]] = await pool.query("SELECT id, role FROM users WHERE id = ?", [req.params.id]);
    if (!target) return res.status(404).json({ error: "User not found." });
    if (target.role === "admin") return res.status(400).json({ error: "Admin accounts cannot be blocked here." });
    await pool.query("UPDATE users SET is_active = ? WHERE id = ?", [req.body.isActive ? 1 : 0, target.id]);
    if (!req.body.isActive) safeEmit(`user:${target.id}`, "account:deleted", { message: "Your account has been blocked by the administrator." });
    res.json({ message: req.body.isActive ? "User unblocked." : "User blocked.", isActive: req.body.isActive });
  })
);

// DELETE /api/admin/users/:id — permanently delete a citizen account.
// Their complaints, notifications, rewards, scans and chat are removed with it (ON DELETE CASCADE).
// The e-mail and phone number become free again, so the person can register a fresh account later.
router.delete(
  "/users/:id",
  asyncHandler(async (req, res) => {
    const [[target]] = await pool.query("SELECT id, role, name, email FROM users WHERE id = ?", [req.params.id]);
    if (!target) return res.status(404).json({ error: "User not found." });
    if (target.role === "admin") return res.status(400).json({ error: "Admin accounts cannot be deleted here." });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query("DELETE FROM users WHERE id = ? AND role = 'user'", [target.id]);
      try {
        await conn.query("DELETE FROM email_otps WHERE email = ?", [target.email]); // table exists only after the first OTP
      } catch {
        /* table not created yet */
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    // Kick the person out of any open tab straight away.
    safeEmit(`user:${target.id}`, "account:deleted", { message: "Your account was deleted by the administrator." });
    setTimeout(() => {
      try {
        getIO().in(`user:${target.id}`).disconnectSockets(true);
      } catch {
        /* socket layer not ready */
      }
    }, 1500);
    safeEmit("admins", "admin:user:deleted", { id: target.id });
    res.json({ message: "User deleted permanently." });
  })
);

// ---------------------------------------------------------------
// FEEDBACK
// ---------------------------------------------------------------
router.get(
  "/feedback",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT f.id, f.type, f.category, f.subject, f.message, f.attachment, f.admin_reply, f.status, f.created_at,
              u.name AS user_name, u.email AS user_email
         FROM feedback f JOIN users u ON u.id = f.user_id ORDER BY f.id DESC LIMIT 300`
    );
    res.json({
      feedback: rows.map((f) => ({
        id: f.id,
        type: f.type,
        category: f.category,
        subject: f.subject,
        message: f.message,
        attachment: f.attachment,
        adminReply: f.admin_reply || "",
        status: f.status,
        createdAt: toIso(f.created_at),
        user: { name: f.user_name, email: f.user_email },
      })),
    });
  })
);

// PATCH /api/admin/feedback/:id  { status?, reply? }
router.patch(
  "/feedback/:id",
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    const reply = req.body.reply === undefined ? undefined : String(req.body.reply).trim().slice(0, 1000);
    if (status !== undefined && !FEEDBACK_STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status." });
    if (status === undefined && reply === undefined) return res.status(400).json({ error: "Nothing to update." });

    const conn = await pool.getConnection();
    let created = null;
    try {
      await conn.beginTransaction();
      const [[fb]] = await conn.query("SELECT id, user_id, subject, status, admin_reply FROM feedback WHERE id = ? FOR UPDATE", [
        req.params.id,
      ]);
      if (!fb) {
        await conn.rollback();
        return res.status(404).json({ error: "Feedback not found." });
      }
      if (status !== undefined) await conn.query("UPDATE feedback SET status = ? WHERE id = ?", [status, fb.id]);
      if (reply !== undefined) await conn.query("UPDATE feedback SET admin_reply = ? WHERE id = ?", [reply || null, fb.id]);

      const replyChanged = reply !== undefined && reply && reply !== (fb.admin_reply || "");
      const statusChanged = status !== undefined && status !== fb.status;
      if (replyChanged || statusChanged) {
        created = await createNotification(conn, fb.user_id, {
          type: "System",
          title: replyChanged ? "Reply to your feedback" : "Feedback status updated",
          description: replyChanged
            ? `Re: "${fb.subject || "Feedback"}" — ${reply}`
            : `Your feedback "${fb.subject || "Feedback"}" is now ${status}.`,
        });
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    if (created) emitNotification(created);
    res.json({ message: "Feedback updated." });
  })
);

// ---------------------------------------------------------------
// SMART BINS — list / add (single or many) / edit / remove / mark emptied
// Every change is pushed live to all citizens (Nearby Bins + Dashboard update by themselves).
// ---------------------------------------------------------------
const BIN_TYPES = ["Wet Waste", "Dry Waste", "Plastic Waste", "E-Waste", "Mixed Waste"];
const DEFAULT_CENTER = { lat: 21.1458, lng: 79.0882 }; // used when the admin leaves the location empty
const MAX_BINS_PER_ADD = 50;

const statusFor = (fill) => (fill >= 100 ? "Full" : fill >= 95 ? "Almost Full" : "Available");

const shapeBin = (b) => ({
  id: b.id,
  name: b.name,
  type: b.type,
  distance: b.distance,
  fill: b.fill,
  status: b.status,
  lat: Number(b.lat),
  lng: Number(b.lng),
  updatedAt: toIso(b.updated_at),
});

async function pushBins() {
  const [rows] = await pool.query("SELECT * FROM bins ORDER BY id ASC");
  safeEmit("public:bins", "bins:update", rows.map(shapeBin));
  return rows;
}

// SWB-0001, SWB-0002 ... next free number
async function nextBinNumber(conn) {
  const [rows] = await conn.query("SELECT id FROM bins");
  let max = 0;
  for (const r of rows) {
    const m = /^SWB-(\d+)$/.exec(r.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max;
}

router.get(
  "/bins",
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM bins ORDER BY fill DESC, id ASC");
    const bins = rows.map(shapeBin);
    const byType = BIN_TYPES.map((t) => ({ type: t, count: bins.filter((b) => b.type === t).length }));
    res.json({ bins, total: bins.length, byType, types: BIN_TYPES });
  })
);

// POST /api/admin/bins  { name, type, lat?, lng?, fill?, quantity? }
// quantity > 1 adds that many bins at once ("Name 1", "Name 2", ...) placed a few metres apart.
router.post(
  "/bins",
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || "").trim();
    const type = String(req.body.type || "").trim();
    const quantity = Math.floor(Number(req.body.quantity ?? 1));
    const fill = req.body.fill === undefined || req.body.fill === "" ? 0 : Math.floor(Number(req.body.fill));
    const hasLat = req.body.lat !== undefined && req.body.lat !== "" && req.body.lat !== null;
    const hasLng = req.body.lng !== undefined && req.body.lng !== "" && req.body.lng !== null;

    if (!name) return res.status(400).json({ error: "Please enter a name / location for the bin (e.g. Gandhi Chowk)." });
    if (name.length > 100) return res.status(400).json({ error: "Name is too long (max 100 characters)." });
    if (!BIN_TYPES.includes(type)) return res.status(400).json({ error: "Please choose a valid bin type." });
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_BINS_PER_ADD) {
      return res.status(400).json({ error: `Quantity must be between 1 and ${MAX_BINS_PER_ADD}.` });
    }
    if (!Number.isFinite(fill) || fill < 0 || fill > 100) return res.status(400).json({ error: "Fill level must be between 0 and 100." });
    if (hasLat !== hasLng) return res.status(400).json({ error: "Enter both latitude and longitude, or leave both empty." });
    let baseLat = DEFAULT_CENTER.lat;
    let baseLng = DEFAULT_CENTER.lng;
    if (hasLat) {
      baseLat = Number(req.body.lat);
      baseLng = Number(req.body.lng);
      if (!(baseLat >= -90 && baseLat <= 90) || !(baseLng >= -180 && baseLng <= 180)) {
        return res.status(400).json({ error: "Latitude / longitude is not valid." });
      }
    }

    const conn = await pool.getConnection();
    const created = [];
    try {
      // two admins adding at the same moment must not get the same SWB-number
      const [[lock]] = await conn.query("SELECT GET_LOCK('swh_add_bins', 10) AS got");
      if (!lock.got) return res.status(503).json({ error: "Another bin update is in progress. Please try again." });
      await conn.beginTransaction();
      let n = await nextBinNumber(conn);
      for (let i = 0; i < quantity; i++) {
        n += 1;
        const id = `SWB-${String(n).padStart(4, "0")}`;
        // several bins in one go -> spread them on a small spiral (~25 m apart) so the pins don't overlap
        const angle = i * 2.4;
        const radius = quantity > 1 ? 0.00022 * Math.sqrt(i + 1) : 0;
        const lat = Number((baseLat + radius * Math.cos(angle)).toFixed(6));
        const lng = Number((baseLng + radius * Math.sin(angle)).toFixed(6));
        const binName = quantity > 1 ? `${name} ${i + 1}` : name;
        await conn.query("INSERT INTO bins (id, name, type, fill, status, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)", [
          id, binName, type, fill, statusFor(fill), lat, lng,
        ]);
        created.push(id);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      try {
        await conn.query("SELECT RELEASE_LOCK('swh_add_bins')");
      } catch {
        /* connection is released anyway */
      }
      conn.release();
    }

    const rows = await pushBins();
    res.status(201).json({
      message: quantity > 1 ? `${quantity} smart bins added.` : "Smart bin added.",
      created,
      total: rows.length,
    });
  })
);

// PATCH /api/admin/bins/:id  { name?, type?, lat?, lng?, fill? }
router.patch(
  "/bins/:id",
  asyncHandler(async (req, res) => {
    const [[bin]] = await pool.query("SELECT * FROM bins WHERE id = ?", [req.params.id]);
    if (!bin) return res.status(404).json({ error: "Bin not found." });

    const sets = [];
    const params = [];
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 100) return res.status(400).json({ error: "Name is required (max 100 characters)." });
      sets.push("name = ?");
      params.push(name);
    }
    if (req.body.type !== undefined) {
      if (!BIN_TYPES.includes(req.body.type)) return res.status(400).json({ error: "Please choose a valid bin type." });
      sets.push("type = ?");
      params.push(req.body.type);
    }
    if (req.body.lat !== undefined || req.body.lng !== undefined) {
      const lat = Number(req.body.lat);
      const lng = Number(req.body.lng);
      if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) return res.status(400).json({ error: "Latitude / longitude is not valid." });
      sets.push("lat = ?", "lng = ?");
      params.push(lat, lng);
    }
    if (req.body.fill !== undefined) {
      const fill = Math.floor(Number(req.body.fill));
      if (!Number.isFinite(fill) || fill < 0 || fill > 100) return res.status(400).json({ error: "Fill level must be between 0 and 100." });
      sets.push("fill = ?", "status = ?");
      params.push(fill, statusFor(fill));
    }
    if (!sets.length) return res.status(400).json({ error: "Nothing to update." });

    await pool.query(`UPDATE bins SET ${sets.join(", ")} WHERE id = ?`, [...params, bin.id]);
    await pushBins();
    res.json({ message: "Bin updated." });
  })
);

// DELETE /api/admin/bins/:id — remove a bin (quantity goes down)
router.delete(
  "/bins/:id",
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("DELETE FROM bins WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Bin not found." });
    const rows = await pushBins();
    res.json({ message: "Bin removed.", total: rows.length });
  })
);

router.post(
  "/bins/:id/empty",
  asyncHandler(async (req, res) => {
    const [result] = await pool.query("UPDATE bins SET fill = 0, status = 'Available' WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Bin not found." });
    await pushBins();
    res.json({ message: "Bin marked as emptied." });
  })
);

module.exports = router;
