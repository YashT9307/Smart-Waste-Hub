const pool = require("../config/db");
const { toIso } = require("./time");

const STEP_LABELS = ["Submitted", "Accepted", "In Progress", "Resolved"];
const STATUSES = [...STEP_LABELS, "Rejected"];
const PRIORITIES = ["Low", "Medium", "High", "Critical"];

function parsePhotos(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw; // MySQL JSON column (older installs) already parsed
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function shapeComplaint(c, steps, { includeOwner = false } = {}) {
  const out = {
    id: c.id,
    type: c.type,
    category: c.category,
    location: c.location,
    lat: c.lat === null || c.lat === undefined ? null : Number(c.lat),
    lng: c.lng === null || c.lng === undefined ? null : Number(c.lng),
    description: c.description,
    photos: parsePhotos(c.photos),
    status: c.status,
    priority: c.priority,
    office: c.office,
    adminNote: c.admin_note || "",
    submittedOn: toIso(c.submitted_on),
    updatedAt: toIso(c.updated_at),
    resolvedAt: toIso(c.resolved_at),
    steps: steps.map((s) => ({ label: s.label, done: !!s.done, time: s.done ? toIso(s.done_at) : null })),
  };
  if (includeOwner) {
    out.user = {
      id: c.user_id,
      name: c.user_name,
      email: c.user_email,
      phone: c.user_phone,
      avatar: c.user_avatar,
    };
  }
  return out;
}

async function loadSteps(conn, ids) {
  if (!ids.length) return new Map();
  const [rows] = await conn.query(
    `SELECT complaint_id, label, done, done_at FROM complaint_steps
      WHERE complaint_id IN (?) ORDER BY complaint_id, step_order ASC`,
    [ids]
  );
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.complaint_id)) map.set(r.complaint_id, []);
    map.get(r.complaint_id).push(r);
  }
  return map;
}

/** Loads complaints (optionally with owner info) + steps in 2 queries. `where` must be a trusted SQL fragment. */
async function loadComplaints(conn, { where = "1=1", params = [], includeOwner = false, orderBy = "c.submitted_on DESC", limit, offset } = {}) {
  const limitSql = limit ? ` LIMIT ${Number(limit)} OFFSET ${Number(offset || 0)}` : "";
  const [rows] = await conn.query(
    `SELECT c.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone, u.avatar AS user_avatar
       FROM complaints c JOIN users u ON u.id = c.user_id
      WHERE ${where} ORDER BY ${orderBy}${limitSql}`,
    params
  );
  const stepMap = await loadSteps(conn, rows.map((r) => r.id));
  return rows.map((r) => shapeComplaint(r, stepMap.get(r.id) || [], { includeOwner }));
}

async function loadComplaint(conn, id, opts = {}) {
  const list = await loadComplaints(conn, { where: "c.id = ?", params: [id], ...opts });
  return list[0] || null;
}

/**
 * Moves a complaint to `status`, keeping the 4-step tracker consistent:
 * steps up to and including the new status are done, later steps are reset.
 * "Rejected" leaves the tracker as-is. Runs inside the caller's transaction.
 */
async function applyStatus(conn, complaintId, status) {
  const [steps] = await conn.query(
    "SELECT id, step_order, label, done FROM complaint_steps WHERE complaint_id = ? ORDER BY step_order ASC",
    [complaintId]
  );
  if (status !== "Rejected") {
    const target = STEP_LABELS.indexOf(status);
    for (const s of steps) {
      if (s.step_order <= target && !s.done) {
        await conn.query("UPDATE complaint_steps SET done = 1, done_at = UTC_TIMESTAMP() WHERE id = ?", [s.id]);
      } else if (s.step_order > target && s.done) {
        await conn.query("UPDATE complaint_steps SET done = 0, done_at = NULL WHERE id = ?", [s.id]);
      }
    }
  }
  await conn.query(
    "UPDATE complaints SET status = ?, resolved_at = CASE WHEN ? = 'Resolved' THEN UTC_TIMESTAMP() ELSE NULL END WHERE id = ?",
    [status, status, complaintId]
  );
}

module.exports = { STEP_LABELS, STATUSES, PRIORITIES, loadComplaints, loadComplaint, applyStatus };
