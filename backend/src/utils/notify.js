const { safeEmit } = require("../config/socket");
const { deliverExternally } = require("./messenger");

/**
 * Inserts a notification row (inside the caller's transaction) and returns it.
 * IMPORTANT: call `emitNotification()` only AFTER the transaction commits —
 * otherwise a client could be told about a row that doesn't exist yet (or that
 * gets rolled back).
 */
async function createNotification(conn, userId, { type, title, description, refId = null }) {
  const [result] = await conn.query(
    `INSERT INTO notifications (user_id, type, title, description, ref_id) VALUES (?, ?, ?, ?, ?)`,
    [userId, type, title, String(description).slice(0, 500), refId]
  );
  return {
    userId,
    notification: {
      id: result.insertId,
      type,
      title,
      desc: String(description).slice(0, 500),
      refId,
      read: false,
      time: new Date().toISOString(),
    },
  };
}

/** Creates one notification per admin account. Returns the list to emit after commit. */
async function createAdminNotifications(conn, data) {
  const [admins] = await conn.query("SELECT id FROM users WHERE role = 'admin' AND is_active = 1");
  const created = [];
  for (const a of admins) created.push(await createNotification(conn, a.id, data));
  return created;
}

function emitNotification(created) {
  const list = Array.isArray(created) ? created : [created];
  for (const c of list) {
    safeEmit(`user:${c.userId}`, "notification:new", c.notification); // live, in the browser
    deliverExternally(c.userId, c.notification); // e-mail, in the background (never blocks / throws)
  }
}

module.exports = { createNotification, createAdminNotifications, emitNotification };
