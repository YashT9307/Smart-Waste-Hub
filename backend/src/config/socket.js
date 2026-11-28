const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const pool = require("./db");
const { BOOT_ID } = require("./boot");

let io = null;

function initSocket(httpServer, corsOrigins) {
  io = new Server(httpServer, {
    cors: { origin: corsOrigins, credentials: true },
  });

  // Auth handshake: the client connects with `auth: { token: "<jwt>" }`.
  //  - valid token  -> joins its private room `user:<id>` (and `admins` if role = admin)
  //  - no/bad token -> anonymous: only receives the public bin feed
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.boot !== BOOT_ID) return next();
      const [[user]] = await pool.query("SELECT id, role, is_active FROM users WHERE id = ?", [payload.id]);
      if (user && user.is_active) {
        socket.userId = user.id;
        socket.role = user.role;
      }
    } catch {
      /* invalid token -> treat as anonymous */
    }
    next();
  });

  io.on("connection", (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
      if (socket.role === "admin") socket.join("admins");
    }
    socket.join("public:bins");
  });

  return io;
}

function getIO() {
  if (!io) throw new Error("Socket.IO not initialized yet.");
  return io;
}

// Never throws — real-time pushes are best-effort; the DB write is the source of truth.
function safeEmit(room, event, payload) {
  try {
    getIO().to(room).emit(event, payload);
  } catch {
    /* socket not ready (e.g. during tests) */
  }
}

module.exports = { initSocket, getIO, safeEmit };
