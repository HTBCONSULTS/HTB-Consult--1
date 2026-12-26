import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireAdmin, type AuthRequest } from "../middleware/auth.js";
import { getUncachableStripeClient } from "../stripeClient.js";
import { logger } from "../lib/logger.js";
import { fulfilCheckoutSession } from "../lib/checkoutFulfilment.js";
import { parsePayLinkInput } from "../lib/payLink.js";
import { withTransaction } from "../lib/tx.js";
import { startOrder, confirmPayment, grantAccess } from "../lib/ledger.js";
import { applyDiscount } from "../lib/paymentRules.js";
import { failed } from "../lib/enrolmentOps.js";

const router = Router();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const httpFor = (code: string) => (code === "not_found" ? 404 : code === "invalid" ? 400 : 409);
const optionalId = (v: unknown) => (typeof v === "string" && v ? v : null);

// ── Check a discount code against a course before checkout ────────────────────
router.post("/discount/check", requireAuth, async (req: AuthRequest, res) => {
  const { course_id, code } = req.body ?? {};
  const currency = req.body?.currency === "NGN" ? "NGN" : "GBP";
  if (!UUID.test(String(course_id)) || typeof code !== "string" || !code.trim()) return res.status(400).json({ error: "course_id and code are required" });
  try {
    const c = (await pool.query(`SELECT price, price_ngn FROM courses WHERE id = $1 AND published = true`, [course_id])).rows[0];
    if (!c) return res.status(404).json({ error: "Course not found" });
    const d = (await pool.query(`SELECT * FROM discount_codes WHERE upper(code) = upper($1)`, [code.trim()])).rows[0];
    if (!d) return res.status(400).json({ error: "That discount code was not recognised." });
    const price = Number(currency === "NGN" ? c.price_ngn : c.price);
    const r = applyDiscount(d, { price, currency, courseId: course_id });
    if (!r.ok) return res.status(400).json({ error: (r as { message: string }).message });
    return res.json({ price, discount: r.discount, final: r.final, currency });
  } catch {
    return res.status(500).json({ error: "Could not check the code" });
  }
});

// All payments go through Stripe. Naira checkout (Stripe's Naira card and bank transfer) is opt-in because
// Stripe has to enable it for the account first. Manual bank transfer is off unless explicitly enabled.
const ngnEnabled = () => process.env.STRIPE_NGN_ENABLED === "true";
const manualBankEnabled = () => process.env.ENABLE_MANUAL_BANK_TRANSFER === "true";

router.get("/options", (_req, res) => res.json({ ngn: ngnEnabled(), bank_transfer: manualBankEnabled() }));

// ── Create Stripe Checkout Session (card in GBP, or Naira when enabled) ───────
router.post("/create-checkout-session", requireAuth, async (req: AuthRequest, res) => {
  const { course_id } = req.body ?? {};
  const cohort_id = optionalId(req.body?.cohort_id);
  const userId = req.user!.id;
  const currency: "GBP" | "NGN" = req.body?.currency === "NGN" ? "NGN" : "GBP";
  if (!UUID.test(String(course_id))) return res.status(400).json({ error: "course_id is required" });
  if (currency === "NGN" && !ngnEnabled()) return res.status(400).json({ error: "Payment in Naira is not available yet. Please pay in pounds by card." });
  let paymentId: string | null = null;
  try {
    const order = await withTransaction(pool, (db) =>
      startOrder(db, { userId, courseId: course_id, cohortId: cohort_id, currency, method: "card", discountCode: optionalId(req.body?.discount_code) })
    );
    if (failed(order)) return res.status(httpFor(order.code)).json({ error: order.message });
    paymentId = order.paymentId;
    // A fully discounted order is already settled and needs no card payment.
    if (order.settled) return res.json({ settled: true, url: `/payment/success?free=1&course_id=${course_id}` });

    const course = (await pool.query(`SELECT title, thumbnail_url FROM courses WHERE id = $1`, [course_id])).rows[0];
    if (currency === "NGN" && order.amountDue < 500) throw Object.assign(new Error("Stripe's minimum for Naira payments is ₦500."), {});
    const stripe = await getUncachableStripeClient();
    const origin = process.env.FRONTEND_URL || `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}` || "http://localhost:5000";
    const session = await stripe.checkout.sessions.create({
      payment_method_types: (currency === "NGN" ? ["ng_card", "ng_bank_transfer"] : ["card"]) as any, // Naira types are newer than the installed Stripe typings
      mode: "payment",
      line_items: [{
        price_data: {
          currency: currency.toLowerCase(),
          unit_amount: Math.round(order.amountDue * 100),
          product_data: { name: course.title, images: course.thumbnail_url ? [course.thumbnail_url] : [], metadata: { course_id } },
        },
        quantity: 1,
      }],
      metadata: { course_id, user_id: userId, reference: order.reference, ...(cohort_id ? { cohort_id } : {}) },
      success_url: `${origin}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/course/${course_id}?payment=cancelled`,
    });
    await pool.query(`UPDATE course_payments SET gateway_transaction_id = $2 WHERE id = $1`, [paymentId, session.id]);
    return res.json({ url: session.url, session_id: session.id });
  } catch (err: any) {
    logger.error("PAYMENT ERROR in create-checkout-session", { message: err.message, type: err.type, code: err.code, statusCode: err.statusCode });
    if (paymentId) await pool.query(`UPDATE course_payments SET payment_status = 'failed', status = 'failed', note = 'Checkout could not be started' WHERE id = $1 AND payment_status = 'pending'`, [paymentId]).catch(() => undefined);
    return res.status(500).json({ error: err.message || "Failed to create checkout session" });
  }
});

// ── Bank transfer: create the order and invoice, hold the place ───────────────
router.post("/bank-transfer/start", requireAuth, async (req: AuthRequest, res) => {
  if (!manualBankEnabled()) return res.status(403).json({ error: "Payments are taken through Stripe. Please use the card checkout." });
  const { course_id } = req.body ?? {};
  const currency = req.body?.currency === "NGN" ? "NGN" : "GBP";
  if (!UUID.test(String(course_id))) return res.status(400).json({ error: "course_id is required" });
  try {
    const order = await withTransaction(pool, (db) =>
      startOrder(db, { userId: req.user!.id, courseId: course_id, cohortId: optionalId(req.body?.cohort_id), currency, method: "bank_transfer", discountCode: optionalId(req.body?.discount_code) })
    );
    if (failed(order)) return res.status(httpFor(order.code)).json({ error: order.message });
    return res.status(201).json({
      payment_id: order.paymentId, reference: order.reference, amount_due: order.amountDue, currency: order.currency,
      discount: order.discount, invoice_number: order.invoice, settled: order.settled,
      bank: {
        bank_name: process.env.BANK_NAME || "", account_name: process.env.BANK_ACCOUNT_NAME || "",
        account_number: process.env.BANK_ACCOUNT_NUMBER || "", instructions: process.env.BANK_INSTRUCTIONS || "Use your payment reference as the transfer narration.",
      },
    });
  } catch (err: any) {
    logger.error("Bank transfer start failed", { message: err.message });
    return res.status(500).json({ error: "Could not start the bank transfer" });
  }
});

// ── Learner: own payments and documents ───────────────────────────────────────
router.get("/mine", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.tx_ref, p.amount, p.currency, p.payment_status, p.method, p.amount_paid, p.amount_refunded,
              GREATEST(p.amount - p.amount_paid, 0) AS balance, p.created_at, c.title AS course_title,
              COALESCE((SELECT json_agg(json_build_object('id', d.id, 'kind', d.kind, 'number', d.number, 'issued_at', d.issued_at) ORDER BY d.issued_at)
                        FROM payment_documents d WHERE d.payment_id = p.id), '[]'::json) AS documents
       FROM course_payments p JOIN courses c ON c.id = p.course_id WHERE p.user_id = $1 ORDER BY p.created_at DESC`,
      [req.user!.id]
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch your payments" });
  }
});

router.get("/documents/:id", requireAuth, async (req: AuthRequest, res) => {
  const docId = String(req.params.id);
  if (!UUID.test(docId)) return res.status(404).json({ error: "Document not found" });
  try {
    const { rows } = await pool.query(`SELECT id, kind, number, user_id, data, issued_at FROM payment_documents WHERE id = $1`, [docId]);
    const d = rows[0];
    if (!d || (d.user_id !== req.user!.id && req.user!.role !== "admin")) return res.status(404).json({ error: "Document not found" });
    return res.json({ id: d.id, kind: d.kind, number: d.number, issued_at: d.issued_at, ...d.data });
  } catch {
    return res.status(500).json({ error: "Failed to fetch the document" });
  }
});

// ── Verify Stripe Session after redirect ──────────────────────────────────────
router.post("/verify-session", requireAuth, async (req: AuthRequest, res) => {
  const { session_id } = req.body;
  const userId = req.user?.id;
  logger.info("VERIFY [1/4] session verification requested", { session_id, user_id: userId });

  if (!session_id) {
    logger.warn("VERIFY error: missing session_id");
    return res.status(400).json({ error: "session_id is required" });
  }

  try {
    const stripe = await getUncachableStripeClient();
    logger.info("VERIFY [2/4] retrieving Stripe session", { session_id });
    const session = await stripe.checkout.sessions.retrieve(session_id);
    logger.info("VERIFY Stripe session retrieved", {
      session_id,
      payment_status: session.payment_status,
      amount_total: session.amount_total,
      metadata: session.metadata,
    });

    if (session.payment_status !== "paid") {
      logger.warn("VERIFY error: payment not completed", { payment_status: session.payment_status, session_id });
      return res.status(400).json({ error: "Payment not completed" });
    }

    if (session.metadata?.user_id !== userId) {
      logger.warn("VERIFY error: session owner mismatch", { session_user: session.metadata?.user_id, request_user: userId });
      return res.status(403).json({ error: "Session does not belong to this user" });
    }

    const result = await withTransaction(pool, (client) => fulfilCheckoutSession(client, session));
    if (result.outcome === "not_paid") {
      logger.warn("VERIFY error: payment not completed", { payment_status: session.payment_status, session_id });
      return res.status(400).json({ error: "Payment not completed" });
    }
    if (result.outcome === "mismatch" || result.outcome === "ignored") {
      return res.status(409).json({ error: "We could not verify this payment automatically. Please contact support with your receipt." });
    }

    logger.info("VERIFY [4/4] enrollment complete", { user_id: userId, outcome: result.outcome });
    return res.json({ success: true, course_id: result.courseId });
  } catch (err: any) {
    logger.error("VERIFY ERROR in verify-session", {
      message: err.message,
      type: err.type,
      code: err.code,
      statusCode: err.statusCode,
      stack: err.stack?.split("\n").slice(0, 4).join(" | "),
    });
    return res.status(500).json({ error: err.message || "Verification error" });
  }
});

// ── Public payment link (/pay) ────────────────────────────────────────────────
// Anyone can pay an amount through Stripe Checkout without an account.
// Nothing is written to enrolments: these payments are tracked in the Stripe dashboard.
router.post("/pay-link", async (req, res) => {
  const parsed = parsePayLinkInput(req.body);
  if (!parsed.value) return res.status(400).json({ error: parsed.error });
  const { name, email, description, currency, amountMinor } = parsed.value;

  try {
    const stripe = await getUncachableStripeClient();
    const origin = process.env.FRONTEND_URL || "https://academy.htbconsults.com";
    const reference = `HTB-PAY-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items: [{
        price_data: {
          currency: currency.toLowerCase(),
          unit_amount: amountMinor,
          product_data: {
            name: "HTB Consult Academy payment",
            ...(description ? { description } : {}),
          },
        },
        quantity: 1,
      }],
      payment_intent_data: { description: description || "HTB Consult Academy payment", metadata: { kind: "pay_link", name, reference } },
      metadata: { kind: "pay_link", name, reference, description },
      success_url: `${origin}/pay/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pay?cancelled=1`,
    });
    logger.info("PAY LINK checkout created", { session_id: session.id, currency, amount_minor: amountMinor, reference });
    return res.json({ url: session.url });
  } catch (err: any) {
    logger.error("PAY LINK error", { message: err.message, type: err.type, code: err.code });
    return res.status(500).json({ error: "We couldn't start the payment. Please try again in a moment." });
  }
});

// Status for the thank-you page. Checkout session ids are unguessable; only pay-link sessions are answered.
router.get("/pay-link/:sessionId", async (req, res) => {
  const { sessionId } = req.params;
  if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return res.status(400).json({ error: "Invalid session" });
  try {
    const stripe = await getUncachableStripeClient();
    const s = await stripe.checkout.sessions.retrieve(sessionId);
    if (s.metadata?.kind !== "pay_link") return res.status(404).json({ error: "Payment not found" });
    return res.json({
      paid: s.payment_status === "paid",
      amount: (s.amount_total ?? 0) / 100,
      currency: (s.currency || "gbp").toUpperCase(),
      reference: s.metadata?.reference ?? null,
    });
  } catch (err: any) {
    if (err.statusCode === 404) return res.status(404).json({ error: "Payment not found" });
    logger.error("PAY LINK status error", { message: err.message, code: err.code });
    return res.status(500).json({ error: "Could not check this payment" });
  }
});

// ── Admin: list all payments ──────────────────────────────────────────────────
router.get("/admin", requireAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.id, p.tx_ref, p.gateway_transaction_id, p.amount, p.currency,
              p.gateway_amount, p.gateway_currency, p.status, p.created_at, p.updated_at,
              u.full_name, u.email,
              c.title AS course_title, c.thumbnail_url,
              e.id AS enrollment_id
       FROM course_payments p
       JOIN users u ON u.id = p.user_id
       JOIN courses c ON c.id = p.course_id
       LEFT JOIN enrollments e ON e.user_id = p.user_id AND e.course_id = p.course_id
       ORDER BY p.created_at DESC`
    );
    return res.json(rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to fetch payments" });
  }
});

// ── Admin: manually confirm enrollment ────────────────────────────────────────
router.post("/admin/manual-enroll", requireAdmin, async (req: AuthRequest, res) => {
  const { payment_id } = req.body ?? {};
  if (!UUID.test(String(payment_id))) return res.status(400).json({ error: "payment_id required" });
  try {
    // Kept for older admin screens: records the outstanding balance as received and enrols the learner.
    const result = await withTransaction(pool, async (db) => {
      const p = (await db.query(`SELECT amount, amount_paid FROM course_payments WHERE id = $1`, [payment_id])).rows[0];
      if (!p) return { ok: false as const, code: "not_found" as const, message: "Payment not found" };
      const owed = Math.round((Number(p.amount) - Number(p.amount_paid)) * 100) / 100;
      if (owed <= 0) { await grantAccess(db, payment_id); return { ok: true as const }; }
      return confirmPayment(db, { paymentId: payment_id, amount: owed, method: "manual", reference: `MANUAL-${Date.now()}`, actor: req.user });
    });
    if (failed(result)) return res.status(httpFor(result.code)).json({ error: result.message });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Manual enroll failed" });
  }
});

export default router;
