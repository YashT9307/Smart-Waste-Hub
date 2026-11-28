// Real e-mail delivery (Gmail / any SMTP). Nothing in here ever throws: a failed e-mail must never
// break a complaint, login or reward. Every attempt is logged in the backend console.
const nodemailer = require("nodemailer");
const pool = require("../config/db");

const flag = (v, fallback) => (v === undefined || v === "" ? fallback : /^(1|true|yes|on)$/i.test(String(v)));
const list = (v, fallback) => String(v === undefined || v === "" ? fallback : v).split(",").map((s) => s.trim()).filter(Boolean);

// ---------------------------------------------------------------- e-mail (SMTP / Gmail)
let transporter;
function getTransporter() {
  if (transporter !== undefined) return transporter || null;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) {
    transporter = false;
    return null;
  }
  const port = Number(process.env.SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}
const emailConfigured = () => Boolean(getTransporter());

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function emailHtml(title, body) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #d6f5dd;border-radius:14px;overflow:hidden">
  <div style="background:#14532d;color:#fff;padding:16px 20px;font-size:17px;font-weight:bold">Smart Waste Hub</div>
  <div style="padding:20px;color:#14261a">
    <h2 style="margin:0 0 10px;font-size:18px;color:#14532d">${esc(title)}</h2>
    <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-line">${esc(body)}</p>
  </div>
  <div style="background:#eefbf1;color:#4b5f52;padding:10px 20px;font-size:11px">This is an automated message from your municipality's Smart Waste Hub.</div>
</div>`;
}

async function sendEmail(to, subject, body) {
  const t = getTransporter();
  if (!t) return { ok: false, skipped: "email not configured" };
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM || `"Smart Waste Hub" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text: body,
      html: emailHtml(subject, body),
    });
    console.log(`[EMAIL] sent to ${to}: ${subject}`);
    return { ok: true };
  } catch (err) {
    console.error(`[EMAIL] FAILED for ${to}:`, err.message);
    return { ok: false, error: err.message };
  }
}

// ---------------------------------------------------------------- fan-out for in-app notifications
/**
 * Called for every in-app notification (see utils/notify.js). Pushes the same message to the
 * citizen's e-mail in the background, in parallel with the live Socket.IO push.
 */
async function deliverExternally(userId, n) {
  try {
    const [[u]] = await pool.query("SELECT email, is_active FROM users WHERE id = ?", [userId]);
    if (!u || !u.is_active) return;

    const emailTypes = list(process.env.NOTIFY_EMAIL_TYPES, "Complaints,System,Rewards");
    const realEmail = u.email && !u.email.endsWith("@phone.smartwastehub.local");

    if (flag(process.env.NOTIFY_EMAIL, true) && realEmail && emailTypes.includes(n.type)) {
      sendEmail(u.email, n.title, n.desc);
    }
  } catch (err) {
    console.error("[notify] external delivery failed:", err.message);
  }
}

module.exports = { sendEmail, deliverExternally, emailConfigured };
