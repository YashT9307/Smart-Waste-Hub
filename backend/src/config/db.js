const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "smart_waste_hub",
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  queueLimit: 0,
  dateStrings: true,
  charset: "utf8mb4",
  timezone: "Z", // JS Dates are sent to MySQL as UTC
});

// Every connection works in UTC, so NOW()/CURRENT_TIMESTAMP and the JS Dates we
// send agree with each other, and the API can safely return ISO timestamps.
pool.pool.on("connection", (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

module.exports = pool;
