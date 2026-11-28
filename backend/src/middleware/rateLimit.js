// Tiny in-memory rate limiter (per key). Good enough for a single Node process;
// swap for `express-rate-limit` + Redis if you ever scale to several servers.
function rateLimit({ windowMs, max, keyFn, message }) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, Math.max(windowMs, 60000)).unref();

  return function limiter(req, res, next) {
    const key = keyFn ? keyFn(req) : req.ip;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const retry = Math.ceil((entry.reset - now) / 1000);
      res.set("Retry-After", String(retry));
      return res.status(429).json({ error: message || `Too many attempts. Try again in ${retry} seconds.` });
    }
    next();
  };
}

module.exports = { rateLimit };
