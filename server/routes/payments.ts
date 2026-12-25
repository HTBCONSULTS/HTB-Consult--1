import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireAdmin, type AuthRequest } from "../middleware/auth.js";
import { getUncachableStripeClient } from "../stripeClient.js";
import { logger } from "../lib/logger.js";
import { fulfilCheckoutSession } from "../lib/checkoutFulfilment.js";
import { parsePayLinkInput } from "../lib/payLink.js";
import { withTransaction } from "../lib/tx.js";
import { availability, REASON_TEXT } from "../lib/cohortRules.js";
import { SEATS_TAKEN_SQL } from "../lib/cohortSeat.js";

const router = Router();

// ── Create Stripe Checkout Session ────────────────────────────────────────────
router.post("/create-checkout-session", requireAuth, async (req: AuthRequest, res) => {
  const { course_id } = req.body;
  const cohort_id: string | null = typeof req.body.cohort_id === "string" && req.body.cohort_id ? req.body.cohort_id : null;
  const userId = req.user?.id;
  logger.info("PAYMENT [1/5] checkout requested", { course_id, user_id: userId });

  if (!course_id) {
    logger.warn("PAYMENT error: missing course_id");
    return res.status(400).json({ error: "course_id is required" });
  }

  try {
    // ── Step 1: fetch course ────────────────────────────────────────────────
    const courseRow = await pool.query(
      `SELECT id, title, price, thumbnail_url FROM courses WHERE id = $1 AND published = true`,
      [course_id]
    );
    if (courseRow.rows.length === 0) {
      logger.warn("PAYMENT error: course not found or unpublished", { course_id });
      return res.status(404).json({ error: "Course not found" });
    }
    const course = courseRow.rows[0];
    logger.info("PAYMENT [2/5] course found", { course_id, title: course.title, price: course.price });

    // ── Step 2: check existing enrollment ──────────────────────────────────
    const enrolled = await pool.query(
      `SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status IN ('active','pending')`,
      [userId, course_id]
    );
    if (enrolled.rows.length > 0) {
      logger.warn("PAYMENT error: user already enrolled", { course_id, user_id: userId });
      return res.status(400).json({ error: "You are already enrolled in this course" });
    }

    // ── Step 2b: a chosen cohort must belong to the course and have room ───
    if (cohort_id) {
      const { rows: ch } = await pool.query(
        `SELECT ch.*, ${SEATS_TAKEN_SQL} AS seats_taken FROM cohorts ch
         WHERE ch.id = $1 AND ch.course_id = $2 AND ch.is_published = true`,
        [cohort_id, course_id]
      );
      if (!ch[0]) return res.status(404).json({ error: "Cohort not found for this course" });
      const a = availability(ch[0], ch[0].seats_taken);
      if (!a.canRegister) return res.status(409).json({ error: REASON_TEXT[a.reason] });
    }

    // ── Step 3: init Stripe ─────────────────────────────────────────────────
    logger.info("PAYMENT [3/5] initialising Stripe client");
    const stripe = await getUncachableStripeClient();

    const amountPence = Math.round(Number(course.price) * 100);
    const origin = process.env.FRONTEND_URL ||
      `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}` ||
      "http://localhost:5000";
    const reference = `HTB-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    logger.info("PAYMENT [4/5] creating Stripe checkout session", {
      amount_pence: amountPence,
      currency: "gbp",
      reference,
      success_url: `${origin}/payment/success`,
      cancel_url: `${origin}/course/${course_id}`,
    });

    // ── Step 4: create Stripe session ──────────────────────────────────────
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "gbp",
            unit_amount: amountPence,
            product_data: {
              name: course.title,
              images: course.thumbnail_url ? [course.thumbnail_url] : [],
              metadata: { course_id },
            },
          },
          quantity: 1,
        },
      ],
      metadata: { course_id, user_id: userId!, reference, ...(cohort_id ? { cohort_id } : {}) },
      success_url: `${origin}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/course/${course_id}?payment=cancelled`,
    });
    logger.info("PAYMENT [5/5] Stripe session created — redirecting user", { session_id: session.id });

    // ── Step 5: record pending payment ─────────────────────────────────────
    await pool.query(
      `INSERT INTO course_payments (user_id, course_id, amount, currency, tx_ref, status, gateway_transaction_id)
       VALUES ($1, $2, $3, 'GBP', $4, 'pending', $5)`,
      [userId, course_id, course.price, reference, session.id]
    );

    return res.json({ url: session.url, session_id: session.id });
  } catch (err: any) {
    logger.error("PAYMENT ERROR in create-checkout-session", {
      message: err.message,
      type: err.type,           // Stripe error type e.g. StripeAuthenticationError
      code: err.code,           // Stripe error code e.g. api_key_invalid
      statusCode: err.statusCode,
      stack: err.stack?.split("\n").slice(0, 4).join(" | "),
    });
    return res.status(500).json({ error: err.message || "Failed to create checkout session" });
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
  const { payment_id } = req.body;
  if (!payment_id) return res.status(400).json({ error: "payment_id required" });
  try {
    const payRow = await pool.query(
      `UPDATE course_payments SET status = 'successful', updated_at = now()
       WHERE id = $1 RETURNING *`,
      [payment_id]
    );
    if (payRow.rows.length === 0) return res.status(404).json({ error: "Payment not found" });
    const p = payRow.rows[0];

    await pool.query(
      `INSERT INTO enrollments (user_id, course_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'active', status_changed_at = now(), updated_at = now()`,
      [p.user_id, p.course_id]
    );

    const courseRow = await pool.query(`SELECT title FROM courses WHERE id = $1`, [p.course_id]);
    const courseTitle = courseRow.rows[0]?.title || "the course";
    await pool.query(
      `INSERT INTO user_notifications (user_id, type, title, body, link)
       VALUES ($1, 'success', $2, $3, $4)`,
      [
        p.user_id,
        "✅ Enrollment Confirmed by Admin",
        `Your enrollment in "${courseTitle}" has been confirmed by our team. You can now access the course.`,
        `/course/${p.course_id}`,
      ]
    );

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Manual enroll failed" });
  }
});

export default router;
