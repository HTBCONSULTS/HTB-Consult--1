import { Router } from "express";
import { pool } from "../db.js";
import { type AuthRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { recordAudit } from "../lib/audit.js";
import { fillTemplate } from "../lib/templates.js";
import { dispatchQueued, queueManual } from "../lib/notify.js";
import { withTransaction } from "../lib/tx.js";
import { logger } from "../lib/logger.js";

const router = Router();
const send = requirePermission("communications.send");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_RECIPIENTS = 2000;

router.get("/templates", send, async (_req, res) => {
  try {
    return res.json((await pool.query(`SELECT key, name, subject, body, variables, active, updated_at FROM email_templates ORDER BY name`)).rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch templates" });
  }
});

router.put("/templates/:key", send, async (req: AuthRequest, res) => {
  const { subject, body, active } = req.body ?? {};
  if (typeof subject !== "string" || !subject.trim() || subject.length > 200) return res.status(400).json({ error: "Enter a subject of up to 200 characters." });
  if (typeof body !== "string" || !body.trim() || body.length > 8000) return res.status(400).json({ error: "Enter a message of up to 8,000 characters." });
  try {
    const { rows } = await pool.query(
      `UPDATE email_templates SET subject = $2, body = $3, active = COALESCE($4, active), updated_at = now() WHERE key = $1 RETURNING key, name, subject, body, variables, active, updated_at`,
      [String(req.params.key), subject.trim(), body, typeof active === "boolean" ? active : null]
    );
    if (!rows[0]) return res.status(404).json({ error: "Template not found" });
    await recordAudit(pool, { actor: req.user, action: "template.update", entityType: "email_template", entityId: rows[0].key });
    return res.json(rows[0]);
  } catch {
    return res.status(500).json({ error: "Could not save the template" });
  }
});

// Shows a template with sample values so staff can check it before saving.
router.post("/preview", send, (req, res) => {
  const { subject, body } = req.body ?? {};
  const sample = { name: "Amaka", course: "Business Analysis Foundations", cohort: " (March intake)", start_date: "02/03/2027", schedule: "Tue and Thu, 18:00 to 20:00", amount: "£150.00", balance: "£75.00", receipt: "REC-2026-00001", reference: "HTB-12345", details: "Start date: 09/03/2027", assignment: "Case study 1", assessment: "Module quiz", due_date: "10/03/2027", link: "https://academy.htbconsults.com" };
  return res.json({ subject: fillTemplate(String(subject ?? ""), sample), body: fillTemplate(String(body ?? ""), sample) });
});

type Audience = { type: "user" | "cohort" | "course"; email?: string; id?: string };

async function recipients(a: Audience): Promise<string[] | { error: string }> {
  if (a.type === "user") {
    const { rows } = await pool.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [String(a.email ?? "").trim()]);
    return rows[0] ? [rows[0].id] : { error: "No account with that email." };
  }
  if (!UUID.test(String(a.id))) return { error: "Choose a cohort or course." };
  const { rows } = a.type === "cohort"
    ? await pool.query(`SELECT DISTINCT user_id FROM enrollments WHERE cohort_id = $1 AND status IN ('active','pending')`, [a.id])
    : await pool.query(`SELECT DISTINCT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`, [a.id]);
  return rows.map((r) => r.user_id);
}

router.post("/send", send, async (req: AuthRequest, res) => {
  const { audience, subject, body } = req.body ?? {};
  if (!audience || !["user", "cohort", "course"].includes(audience.type)) return res.status(400).json({ error: "Choose who to send to." });
  if (typeof subject !== "string" || !subject.trim() || subject.length > 200) return res.status(400).json({ error: "Enter a subject of up to 200 characters." });
  if (typeof body !== "string" || !body.trim() || body.length > 8000) return res.status(400).json({ error: "Enter a message of up to 8,000 characters." });
  try {
    const ids = await recipients(audience);
    if (!Array.isArray(ids)) return res.status(400).json({ error: ids.error });
    if (ids.length === 0) return res.status(400).json({ error: "That group has no learners to send to." });
    if (ids.length > MAX_RECIPIENTS) return res.status(400).json({ error: `That is more than ${MAX_RECIPIENTS} recipients. Send to a smaller group.` });
    await withTransaction(pool, async (db) => { for (const id of ids) await queueManual(db, { userId: id, subject: subject.trim(), body, sentBy: req.user!.id }); });
    await recordAudit(pool, { actor: req.user, action: "communication.send", entityType: "communication", details: { audience: audience.type, id: audience.id ?? null, recipients: ids.length, subject } });
    dispatchQueued(pool).catch(() => undefined);
    return res.json({ success: true, queued: ids.length });
  } catch (err) {
    logger.error("Manual send failed", { error: (err as Error).message });
    return res.status(500).json({ error: "The message could not be queued" });
  }
});

router.get("/history", send, async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.email, c.template_key, c.kind, c.subject, c.status, c.attempts, c.error, c.created_at, c.sent_at, u.full_name
       FROM communications c LEFT JOIN users u ON u.id = c.user_id WHERE ($1::text IS NULL OR c.status = $1) ORDER BY c.created_at DESC LIMIT 200`, [status]
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch history" });
  }
});

router.post("/retry", send, async (req: AuthRequest, res) => {
  try {
    await pool.query(`UPDATE communications SET status = 'queued', attempts = 0, error = NULL WHERE status = 'failed'`);
    const sent = await dispatchQueued(pool, 50);
    return res.json({ success: true, sent });
  } catch {
    return res.status(500).json({ error: "Retry failed" });
  }
});

export default router;
