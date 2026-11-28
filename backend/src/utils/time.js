// MySQL DATETIME strings (UTC, e.g. "2026-10-02 10:30:00") -> ISO 8601 ("2026-10-02T10:30:00Z")
function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value).replace(" ", "T") + "Z";
}

module.exports = { toIso };
