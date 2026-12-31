import { Router } from "express";
import { pool } from "../db.js";
import { type AuthRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { recordAudit } from "../lib/audit.js";
import { withTransaction } from "../lib/tx.js";
import { confirmPayment, refundPayment, waivePayment, failPayment } from "../lib/ledger.js";
import { failed } from "../lib/enrolmentOps.js";
import { PAYMENT_STATUSES } from "../lib/paymentRules.js";
import { logger } from "../lib/logger.js";

const router = Router();
const view = requirePermission("payments.view");
const verify = requirePermission("payments.verify");
const refund = requirePermission("payments.refund");
const discounts = requirePermission("discounts.manage");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const httpFor = (code: string) => (code === "not_found" ? 404 : code === "invalid" ? 400 : 409);
const idOf = (req: { params: Record<string, unknown> }) => String(req.params.id);

router.get("/payments", view, async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  if (status && !(PAYMENT_STATUSES as string[]).includes(status)) return res.status(400).json({ error: "Unknown status" });
  const q = typeof req.query.q === "string" && req.query.q.trim() ? `%${req.query.q.trim()}%` : null;
  const from = typeof req.query.from === "string" && DATE.test(req.query.from) ? req.query.from : null;
  const to = typeof req.query.to === "string" && DATE.test(req.query.to) ? req.query.to : null;
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.tx_ref, p.amount, p.currency, p.payment_status, p.method, p.amount_paid, p.amount_refunded,
              GREATEST(p.amount - p.amount_paid, 0) AS balance, p.list_amount, p.discount_amount, p.created_at,
              (SELECT max(t.created_at) FROM payment_transactions t WHERE t.payment_id = p.id AND t.kind = 'payment') AS paid_at,
              u.full_name, u.email, c.title AS course_title, ch.name AS cohort_name, d.code AS discount_code
       FROM course_payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
       LEFT JOIN cohorts ch ON ch.id = p.cohort_id LEFT JOIN discount_codes d ON d.id = p.discount_code_id
       WHERE ($1::text IS NULL OR p.payment_status = $1) AND ($2::text IS NULL OR u.email ILIKE $2 OR u.full_name ILIKE $2 OR p.tx_ref ILIKE $2)
         AND ($3::date IS NULL OR p.created_at >= $3::date) AND ($4::date IS NULL OR p.created_at < ($4::date + 1))
       ORDER BY p.created_at DESC LIMIT 500`,
      [status, q, from, to]
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch payments" });
  }
});

router.get("/payments/:id", view, async (req, res) => {
  const id = idOf(req);
  if (!UUID.test(id)) return res.status(404).json({ error: "Payment not found" });
  try {
    const p = (await pool.query(
      `SELECT p.*, u.full_name, u.email, c.title AS course_title FROM course_payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id WHERE p.id = $1`, [id])).rows[0];
    if (!p) return res.status(404).json({ error: "Payment not found" });
    const [tx, docs] = await Promise.all([
      pool.query(`SELECT t.id, t.kind, t.amount, t.method, t.reference, t.note, t.created_at, u.full_name AS recorded_by FROM payment_transactions t LEFT JOIN users u ON u.id = t.recorded_by WHERE t.payment_id = $1 ORDER BY t.created_at`, [id]),
      pool.query(`SELECT id, kind, number, issued_at FROM payment_documents WHERE payment_id = $1 ORDER BY issued_at`, [id]),
    ]);
    return res.json({ ...p, transactions: tx.rows, documents: docs.rows });
  } catch {
    return res.status(500).json({ error: "Failed to fetch the payment" });
  }
});

// Money still owed, with totals per currency.
router.get("/balances", view, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.tx_ref, p.amount, p.amount_paid, p.currency, p.method, p.payment_status, p.created_at,
              GREATEST(p.amount - p.amount_paid, 0) AS balance, u.full_name, u.email, c.title AS course_title
       FROM course_payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
       WHERE p.payment_status IN ('pending','partially_paid') ORDER BY p.created_at`
    );
    const totals: Record<string, number> = {};
    for (const r of rows) totals[r.currency] = Math.round(((totals[r.currency] ?? 0) + Number(r.balance)) * 100) / 100;
    return res.json({ rows, totals });
  } catch {
    return res.status(500).json({ error: "Failed to fetch balances" });
  }
});

// Money in, money out and counts by status for a date range, to reconcile against bank and Stripe statements.
router.get("/reconciliation", view, async (req, res) => {
  const from = typeof req.query.from === "string" ? req.query.from : "1970-01-01";
  const to = typeof req.query.to === "string" ? req.query.to : "2999-12-31";
  if (!DATE.test(from) || !DATE.test(to)) return res.status(400).json({ error: "Dates must be YYYY-MM-DD" });
  try {
    const [byMethod, byStatus] = await Promise.all([
      pool.query(
        `SELECT p.currency, t.method,
                COALESCE(sum(t.amount) FILTER (WHERE t.kind = 'payment'), 0) AS received,
                COALESCE(sum(t.amount) FILTER (WHERE t.kind = 'refund'), 0) AS refunded,
                COUNT(*) AS entries
         FROM payment_transactions t JOIN course_payments p ON p.id = t.payment_id
         WHERE t.created_at >= $1::date AND t.created_at < ($2::date + 1)
         GROUP BY p.currency, t.method ORDER BY p.currency, t.method`, [from, to]),
      pool.query(`SELECT payment_status, currency, COUNT(*) AS payments, COALESCE(sum(amount),0) AS due, COALESCE(sum(amount_paid),0) AS paid
                  FROM course_payments WHERE created_at >= $1::date AND created_at < ($2::date + 1) GROUP BY payment_status, currency ORDER BY currency, payment_status`, [from, to]),
    ]);
    return res.json({ from, to, by_method: byMethod.rows, by_status: byStatus.rows });
  } catch {
    return res.status(500).json({ error: "Failed to build the reconciliation" });
  }
});

async function act<T extends { ok: boolean }>(req: AuthRequest, res: any, action: string, run: (db: any) => Promise<T>, details: Record<string, unknown>) {
  const id = idOf(req);
  if (!UUID.test(id)) return res.status(404).json({ error: "Payment not found" });
  try {
    const result: any = await withTransaction(pool, run);
    if (failed(result)) return res.status(httpFor(result.code)).json({ error: result.message });
    await recordAudit(pool, { actor: req.user, action, entityType: "payment", entityId: id, details });
    return res.json({ success: true, ...result });
  } catch (err) {
    logger.error("Payment action failed", { action, error: (err as Error).message });
    return res.status(500).json({ error: "The action could not be completed" });
  }
}

router.post("/payments/:id/confirm", verify, (req: AuthRequest, res) => {
  const { amount, method, reference, note } = req.body ?? {};
  const m = method === "manual" ? "manual" : "bank_transfer";
  return act(req, res, "payment.confirm", (db) => confirmPayment(db, { paymentId: idOf(req), amount: Number(amount), method: m, reference, note, actor: req.user }), { amount, method: m, reference });
});

router.post("/payments/:id/refund", refund, (req: AuthRequest, res) => {
  const { amount, reason, revoke_access, reference } = req.body ?? {};
  if (typeof reason !== "string" || !reason.trim()) return res.status(400).json({ error: "A reason is required for a refund." });
  return act(req, res, "payment.refund", (db) => refundPayment(db, { paymentId: idOf(req), amount: Number(amount), reason: reason.trim(), revokeAccess: !!revoke_access, reference, actor: req.user }), { amount, reason, revoke_access: !!revoke_access });
});

router.post("/payments/:id/waive", refund, (req: AuthRequest, res) =>
  act(req, res, "payment.waive", (db) => waivePayment(db, idOf(req), req.user, String(req.body?.note ?? "").slice(0, 500)), { note: req.body?.note })
);

router.post("/payments/:id/fail", verify, (req: AuthRequest, res) =>
  act(req, res, "payment.fail", (db) => failPayment(db, idOf(req), String(req.body?.note ?? "").slice(0, 500)), { note: req.body?.note })
);

// ── Discount codes ───────────────────────────────────────────────────────────
router.get("/discounts", discounts, async (_req, res) => {
  try {
    const { rows } = await pool.query(`SELECT d.*, c.title AS course_title FROM discount_codes d LEFT JOIN courses c ON c.id = d.course_id ORDER BY d.created_at DESC`);
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch discount codes" });
  }
});

function parseDiscount(b: any): { error: string } | { v: any } {
  const code = String(b?.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return { error: "Code must be 3 to 32 letters, numbers, dashes or underscores." };
  const type = b?.discount_type === "fixed" ? "fixed" : b?.discount_type === "percent" ? "percent" : null;
  if (!type) return { error: "Choose percent or fixed." };
  const value = Number(b?.value);
  if (!(value > 0) || (type === "percent" && value > 100)) return { error: type === "percent" ? "A percentage must be between 0 and 100." : "Enter an amount greater than zero." };
  const currency = type === "fixed" ? (b?.currency === "NGN" ? "NGN" : "GBP") : null;
  const maxUses = b?.max_uses === undefined || b?.max_uses === "" ? 0 : Number(b.max_uses);
  if (!Number.isInteger(maxUses) || maxUses < 0) return { error: "Maximum uses must be a whole number, 0 for unlimited." };
  const from = b?.valid_from || null, until = b?.valid_until || null;
  if ((from && !DATE.test(from)) || (until && !DATE.test(until))) return { error: "Dates must be YYYY-MM-DD." };
  if (from && until && until < from) return { error: "The end date cannot be before the start date." };
  const courseId = b?.course_id || null;
  if (courseId && !UUID.test(courseId)) return { error: "Invalid course." };
  return { v: { code, type, value, currency, maxUses, from, until, courseId, note: String(b?.note ?? "").slice(0, 300), active: b?.active !== false } };
}

router.post("/discounts", discounts, async (req: AuthRequest, res) => {
  const r = parseDiscount(req.body);
  if ("error" in r) return res.status(400).json({ error: r.error });
  const v = r.v;
  try {
    const { rows } = await pool.query(
      `INSERT INTO discount_codes (code, discount_type, value, currency, course_id, max_uses, valid_from, valid_until, note, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [v.code, v.type, v.value, v.currency, v.courseId, v.maxUses, v.from, v.until, v.note, v.active]
    );
    await recordAudit(pool, { actor: req.user, action: "discount.create", entityType: "discount", entityId: rows[0].id, details: { code: v.code } });
    return res.status(201).json(rows[0]);
  } catch (err: any) {
    if (err.code === "23505") return res.status(409).json({ error: "That code already exists." });
    return res.status(500).json({ error: "Could not create the code" });
  }
});

router.patch("/discounts/:id", discounts, async (req: AuthRequest, res) => {
  const id = idOf(req);
  if (!UUID.test(id)) return res.status(404).json({ error: "Not found" });
  const b = req.body ?? {};
  try {
    const { rows } = await pool.query(
      `UPDATE discount_codes SET active = COALESCE($2, active), max_uses = COALESCE($3, max_uses),
              valid_until = CASE WHEN $4::boolean THEN $5::date ELSE valid_until END, note = COALESCE($6, note) WHERE id = $1 RETURNING *`,
      [id, typeof b.active === "boolean" ? b.active : null, Number.isInteger(b.max_uses) && b.max_uses >= 0 ? b.max_uses : null, "valid_until" in b, DATE.test(b.valid_until ?? "") ? b.valid_until : null, typeof b.note === "string" ? b.note.slice(0, 300) : null]
    );
    if (!rows[0]) return res.status(404).json({ error: "Not found" });
    await recordAudit(pool, { actor: req.user, action: "discount.update", entityType: "discount", entityId: id, details: b });
    return res.json(rows[0]);
  } catch {
    return res.status(500).json({ error: "Could not update the code" });
  }
});

router.delete("/discounts/:id", discounts, async (req: AuthRequest, res) => {
  const id = idOf(req);
  if (!UUID.test(id)) return res.status(404).json({ error: "Not found" });
  try {
    const used = await pool.query(`SELECT 1 FROM course_payments WHERE discount_code_id = $1 LIMIT 1`, [id]);
    if (used.rows.length) return res.status(409).json({ error: "This code has been used. Deactivate it instead." });
    await pool.query(`DELETE FROM discount_codes WHERE id = $1`, [id]);
    await recordAudit(pool, { actor: req.user, action: "discount.delete", entityType: "discount", entityId: id });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Could not delete the code" });
  }
});

export default router;
