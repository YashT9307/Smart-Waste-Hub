// A fresh random id every time the backend starts. It is stored inside every login token, so
// when the server is stopped / restarted all old sessions become invalid and everyone
// (admin or citizen) has to log in again.
const crypto = require("crypto");
module.exports = { BOOT_ID: crypto.randomBytes(8).toString("hex") };
