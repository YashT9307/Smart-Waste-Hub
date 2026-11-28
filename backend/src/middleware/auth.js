const jwt = require("jsonwebtoken");
const pool = require("../config/db");
const { BOOT_ID } = require("../config/boot");

function readToken(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

/**
 * Verifies the JWT, then re-checks the user in the database so that a deleted
 * or blocked account (or a role change) takes effect immediately instead of
 * waiting for the token to expire.
 */
async function authRequired(req, res, next) {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ error: "Missing or invalid Authorization header." });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }

  // Token from an earlier server run -> force a fresh login.
  if (payload.boot !== BOOT_ID) {
    return res.status(401).json({ error: "Session ended because the server restarted. Please log in again." });
  }

  try {
    const [[user]] = await pool.query("SELECT id, email, role, is_active FROM users WHERE id = ?", [payload.id]);
    if (!user) return res.status(401).json({ error: "Account no longer exists." });
    if (!user.is_active) return res.status(403).json({ error: "This account has been blocked. Contact support." });
    req.user = { id: user.id, email: user.email, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}

function adminRequired(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

module.exports = { authRequired, adminRequired };
