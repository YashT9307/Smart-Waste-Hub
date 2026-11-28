// Central error handler — keeps route files free of repetitive try/catch noise.
function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Body too large / malformed JSON are client errors, not server errors.
  if (err.type === "entity.too.large") return res.status(413).json({ error: "The upload is too large. Try a smaller photo." });
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON in request body." });

  const status = err.status || 500;
  if (status >= 500) console.error("[ERROR]", err);
  // Never leak SQL / stack details to the browser on a 500.
  const message = status >= 500 && process.env.NODE_ENV === "production" ? "Internal server error." : err.message || "Internal server error.";
  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
