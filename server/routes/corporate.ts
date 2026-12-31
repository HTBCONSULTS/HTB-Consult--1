import { Router } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { sendEmail } from "../lib/email.js";
import { logger } from "../lib/logger.js";
import { saveSubmission, markEmailed } from "../lib/formSubmissions.js";

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export const ORG_TYPES = ["Business", "School", "College or university", "Public sector", "Charity or non-profit", "Other"] as const;
export const DISCIPLINES = [
  "Business Analysis & Digital Transformation",
  "Cybersecurity & Information Security",
  "Agile, Product & Project Management",
  "Artificial Intelligence & Emerging Technologies",
  "Leadership & Professional Development",
  "Process Improvement & Change Management",
  "Not sure yet, I would like advice",
] as const;
export const GROUP_SIZES = ["1 to 10", "11 to 25", "26 to 50", "51 to 100", "More than 100"] as const;
export const DELIVERY = ["Live online", "On site at our premises", "Hybrid (online and on site)", "Not sure yet"] as const;

const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || req.ip || ""),
  validate: { xForwardedForHeader: false },
  message: { error: "Too many enquiries from this connection. Please try again later or email training@htbconsults.com." },
});

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/[\r\n]+/g, " ").slice(0, max) : "");

// Corporate training enquiry: validated, rate-limited, emailed to the Academy team with Reply-To set to the contact.
router.post("/", limiter, async (req, res) => {
  const b = req.body ?? {};
  if (b.website) return res.json({ ok: true }); // honeypot

  const org = text(b.organisation, 150);
  const type = text(b.organisationType, 60);
  const name = text(b.contactName, 100);
  const role = text(b.role, 100);
  const email = text(b.email, 254).toLowerCase();
  const phone = text(b.phone, 40);
  const size = text(b.groupSize, 40);
  const delivery = text(b.delivery, 60);
  const timeframe = text(b.timeframe, 100);
  const location = text(b.location, 150);
  const objectives = typeof b.objectives === "string" ? b.objectives.trim() : "";
  const disciplines = Array.isArray(b.disciplines) ? b.disciplines.map((d: unknown) => text(d, 120)).filter((d: string) => (DISCIPLINES as readonly string[]).includes(d)) : [];

  if (!org) return res.status(400).json({ error: "Please enter your organisation's name." });
  if (!(ORG_TYPES as readonly string[]).includes(type)) return res.status(400).json({ error: "Please choose your type of organisation." });
  if (!name) return res.status(400).json({ error: "Please enter your name." });
  if (!emailPattern.test(email)) return res.status(400).json({ error: "Please enter a valid work email address." });
  if (disciplines.length === 0) return res.status(400).json({ error: "Please choose at least one training area." });
  if (!(GROUP_SIZES as readonly string[]).includes(size)) return res.status(400).json({ error: "Please choose the approximate number of participants." });
  if (!(DELIVERY as readonly string[]).includes(delivery)) return res.status(400).json({ error: "Please choose a preferred delivery format." });
  if (!objectives || objectives.length > 4000) return res.status(400).json({ error: "Please describe your training objectives (up to 4000 characters)." });
  if (b.consent !== true) return res.status(400).json({ error: "Please confirm that you have read the privacy notice." });

  const rows: [string, string][] = [
    ["Organisation", org], ["Type", type], ["Contact", `${name}${role ? `, ${role}` : ""}`], ["Email", email], ["Phone", phone || "Not given"],
    ["Training areas", disciplines.join("; ")], ["Participants", size], ["Delivery", delivery], ["Location", location || "Not given"], ["Timeframe", timeframe || "Not given"],
  ];
  const to = process.env.CONTACT_TO || "training@htbconsults.com";
  const savedId = await saveSubmission({
    formType: "corporate",
    name,
    email,
    summary: `${org} · ${size} · ${disciplines.join("; ")}`,
    payload: Object.fromEntries([...rows, ["Objectives", objectives]]),
  });
  try {
    const sent = await sendEmail({
      to,
      replyTo: email,
      subject: `Corporate training enquiry: ${org}`,
      html: `<h2>Corporate training enquiry</h2><table cellpadding="6">${rows.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${esc(v)}</td></tr>`).join("")}</table><p><strong>Objectives</strong></p><p style="white-space:pre-wrap">${esc(objectives)}</p><hr><p style="color:#888;font-size:12px">Sent from the corporate training form on academy.htbconsults.com. Reply to this email to respond to ${esc(name)}.</p>`,
      text: `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nObjectives:\n${objectives}`,
    });
    if (sent) await markEmailed(savedId);
    if (!sent && !savedId) return res.status(503).json({ error: "We couldn't send your enquiry right now. Please email training@htbconsults.com." });
    return res.json({ ok: true });
  } catch (err: any) {
    logger.error("Corporate enquiry email failed", { message: err?.message });
    if (savedId) return res.json({ ok: true });
    return res.status(502).json({ error: "We couldn't send your enquiry right now. Please email training@htbconsults.com." });
  }
});

export default router;
