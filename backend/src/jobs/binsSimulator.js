const pool = require("../config/db");
const { safeEmit } = require("../config/socket");

function statusFor(fill) {
  return fill >= 100 ? "Full" : fill >= 95 ? "Almost Full" : "Available";
}

// Simulates IoT bin sensors (there is no real hardware): fill levels creep up,
// are saved to MySQL, and broadcast live to every connected client.
// Full bins are "collected" by a truck after a while so the demo never gets stuck
// with every bin at 100% forever. Admins can also empty a bin by hand.
function startBinsSimulator(intervalMs = 15000) {
  setInterval(async () => {
    try {
      const [bins] = await pool.query("SELECT id, fill FROM bins");
      if (!bins.length) return;

      for (const bin of bins) {
        let next;
        if (bin.fill >= 100) {
          // 15% chance per tick that the truck empties a full bin
          next = Math.random() < 0.15 ? Math.floor(Math.random() * 10) : 100;
        } else {
          next = Math.min(100, bin.fill + Math.floor(Math.random() * 3));
        }
        if (next !== bin.fill) {
          await pool.query("UPDATE bins SET fill = ?, status = ? WHERE id = ?", [next, statusFor(next), bin.id]);
        }
      }

      const [updated] = await pool.query("SELECT * FROM bins ORDER BY id ASC");
      safeEmit(
        "public:bins",
        "bins:update",
        updated.map((b) => ({
          id: b.id,
          name: b.name,
          type: b.type,
          distance: b.distance,
          fill: b.fill,
          status: b.status,
          lat: Number(b.lat),
          lng: Number(b.lng),
        }))
      );
    } catch (err) {
      console.error("[binsSimulator] error:", err.message);
    }
  }, intervalMs);
}

module.exports = { startBinsSimulator };
