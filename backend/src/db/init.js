/**
 * One-time DB bootstrap (safe to re-run any number of times):
 *  1. creates the database + all tables (schema.sql)
 *  2. upgrades an OLDER database in place (adds any missing columns)
 *  3. seeds waste-point config + demo bins (seed.sql)
 *  4. creates the first ADMIN account from ADMIN_EMAIL / ADMIN_PASSWORD in .env
 *
 * Usage: npm run db:init   (reads .env for MySQL credentials)
 *
 * For cloud databases (TiDB Cloud, Aiven, ...) set DB_SSL=true so the
 * connection uses TLS.
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

// [table, column, definition] — added only if the column is missing (for databases
// created by an earlier version of this project).
const COLUMN_MIGRATIONS = [
  ["users", "role", "ENUM('user','admin') NOT NULL DEFAULT 'user'"],
  ["users", "is_active", "TINYINT(1) NOT NULL DEFAULT 1"],
  ["complaints", "lat", "DECIMAL(10,7) NULL"],
  ["complaints", "lng", "DECIMAL(10,7) NULL"],
  ["complaints", "admin_note", "TEXT NULL"],
  ["complaints", "resolved_at", "DATETIME NULL"],
  ["complaint_steps", "done_at", "DATETIME NULL"],
  ["notifications", "ref_id", "VARCHAR(40) NULL"],
  ["feedback", "attachment", "LONGTEXT NULL"],
  ["feedback", "admin_reply", "TEXT NULL"],
  ["ai_scans", "weight_kg", "DECIMAL(6,2) NOT NULL DEFAULT 0"],
  ["ai_scans", "recycled", "TINYINT(1) NOT NULL DEFAULT 0"],
  ["ai_scans", "coverage", "INT NOT NULL DEFAULT 0"],
  ["feedback", "updated_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
];

async function columnExists(conn, db, table, column) {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [db, table, column]
  );
  return rows.length > 0;
}

async function run() {
  const dbName = process.env.DB_NAME || "smart_waste_hub";
  const useSsl = String(process.env.DB_SSL).toLowerCase() === "true";
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
    ...(useSsl ? { ssl: { minVersion: "TLSv1.2" } } : {}),
  });

  console.log("Connected to MySQL server. Running schema.sql ...");
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8").replace(/smart_waste_hub/g, dbName);
  await connection.query(schema);
  console.log("Schema created/verified.");

  await connection.query(`USE \`${dbName}\``);

  // Older installs: the `photos` column used to be JSON. LONGTEXT is portable (MySQL + MariaDB).
  try {
    await connection.query("ALTER TABLE complaints MODIFY photos LONGTEXT NULL");
  } catch (e) {
    console.warn("(note) could not convert complaints.photos to LONGTEXT:", e.message);
  }

  for (const [table, column, definition] of COLUMN_MIGRATIONS) {
    if (!(await columnExists(connection, dbName, table, column))) {
      console.log(`Migrating: adding ${table}.${column}`);
      await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  }
  // Helpful indexes for older databases (ignore "duplicate key name" errors).
  for (const sql of [
    "CREATE INDEX idx_complaints_user ON complaints (user_id)",
    "CREATE INDEX idx_complaints_status ON complaints (status)",
  ]) {
    try {
      await connection.query(sql);
    } catch {
      /* already exists */
    }
  }

  console.log("Running seed.sql ...");
  const seed = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8").replace(/smart_waste_hub/g, dbName);
  await connection.query(seed);
  console.log("Seed data inserted/verified.");

  // ---- First admin account ----
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 8) {
      console.warn("ADMIN_PASSWORD must be at least 8 characters — admin account NOT created.");
    } else {
      const [[existing]] = await connection.query("SELECT id, role FROM users WHERE email = ?", [adminEmail]);
      const hash = await bcrypt.hash(adminPassword, 10);
      if (existing) {
        await connection.query(
          "UPDATE users SET role = 'admin', is_active = 1, password_hash = ?, auth_provider = 'local' WHERE id = ?",
          [hash, existing.id]
        );
        console.log(`Admin account updated: ${adminEmail}`);
      } else {
        await connection.query(
          `INSERT INTO users (name, email, password_hash, auth_provider, role, avatar)
           VALUES (?, ?, ?, 'local', 'admin', ?)`,
          [
            process.env.ADMIN_NAME || "Municipal Admin",
            adminEmail,
            hash,
            "https://api.dicebear.com/7.x/initials/svg?seed=Admin",
          ]
        );
        console.log(`Admin account created: ${adminEmail}`);
      }
    }
  } else {
    console.warn("ADMIN_EMAIL / ADMIN_PASSWORD not set in .env — no admin account created.");
  }

  await connection.end();
  console.log(`Database initialization complete: ${dbName}`);
}

run().catch((err) => {
  console.error("\nDB init failed:", err.message);
  if (err.code === "ECONNREFUSED") console.error("-> MySQL is not running. Start MySQL (XAMPP / MySQL service) and try again.");
  if (err.code === "ER_ACCESS_DENIED_ERROR") console.error("-> Wrong DB_USER / DB_PASSWORD. Fix them in backend/.env and try again.");
  if (/SSL|TLS|secure connection/i.test(err.message)) console.error("-> Cloud databases need TLS. Set DB_SSL=true in the environment.");
  process.exit(1);
});