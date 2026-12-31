import { Router } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { sendEmail } from "../lib/email.js";
import { logger } from "../lib/logger.js";
import { saveSubmission, markEmailed } from "../lib/formSubmissions.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Each message sends a real email, so keep a tight per-IP cap.
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  // Requests arrive through Vercel and Fly, so req.ip is a proxy; the first X-Forwarded-For entry is the visitor.
  // shortcut: that header can be spoofed to dodge the cap; fine for a spam brake, use a captcha if abuse appears.
  keyGenerator: (req) => ipKeyGenerator(String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || req.ip || ""),
  validate: { xForwardedForHeader: false },
  message: { error: "Too many messages. Please try again later or email training@htbconsults.com." },
});

// Contact page form: emails the message to the team inbox, with Reply-To set to the sender.
router.post("/", contactLimiter, async (req, res) => {
  const { name, email, subject, message, website } = req.body ?? {};
  if (website) return res.json({ ok: true }); // honeypot

  const n = typeof name === "string" ? name.trim() : "";
  const e = typeof email === "string" ? email.trim().toLowerCase() : "";
  const s = typeof subject === "string" ? subject.trim().replace(/[\r\n]+/g, " ") : "";
  const m = typeof message === "string" ? message.trim() : "";
  if (!n || n.length > 100) return res.status(400).json({ error: "Please enter your full name." });
  if (!emailPattern.test(e) || e.length > 254) return res.status(400).json({ error: "Please enter a valid email address." });
  if (s.length > 200) return res.status(400).json({ error: "Subject is too long." });
  if (!m || m.length > 5000) return res.status(400).json({ error: "Please enter a message (up to 5000 characters)." });

  const to = process.env.CONTACT_TO || "training@htbconsults.com";
  const savedId = await saveSubmission({ formType: "contact", name: n, email: e, summary: s || m, payload: { name: n, email: e, subject: s, message: m } });
  try {
    const sent = await sendEmail({
      to,
      replyTo: e,
      subject: `Website contact: ${s || "New message"} — ${n}`,
      html: `<p><strong>From:</strong> ${esc(n)} &lt;${esc(e)}&gt;</p>${s ? `<p><strong>Subject:</strong> ${esc(s)}</p>` : ""}<p style="white-space:pre-wrap">${esc(m)}</p><hr><p style="color:#888;font-size:12px">Sent from the contact form on academy.htbconsults.com. Reply to this email to answer ${esc(n)}.</p>`,
      text: `From: ${n} <${e}>\n${s ? `Subject: ${s}\n` : ""}\n${m}`,
    });
    if (sent) await markEmailed(savedId);
    // The message is saved even when the email fails, so the team can still read it in the admin.
    if (!sent && !savedId) return res.status(503).json({ error: "We couldn't send your message right now. Please email training@htbconsults.com." });
    return res.json({ ok: true });
  } catch (err: any) {
    logger.error("Contact form email failed", { message: err?.message });
    if (savedId) return res.json({ ok: true });
    return res.status(502).json({ error: "We couldn't send your message right now. Please email training@htbconsults.com." });
  }
});

export default router;
