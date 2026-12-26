/**
 * Turns a paid Stripe Checkout session into an enrolment.
 *
 * Called from the Stripe webhook (so access is granted even if the learner closes the
 * browser) and from /verify-session (so the learner sees it immediately). Both paths are
 * safe to repeat: the payment is flipped to successful once, the enrolment is inserted with
 * ON CONFLICT DO NOTHING, and the confirmation notice is only written when the enrolment is new.
 */
import { logger } from "./logger.js";
import { claimCohortSeat } from "./cohortSeat.js";
import { recordTransaction, countDiscountUse } from "./ledger.js";
import { queueEmail, courseVars } from "./notify.js";
import { appBaseUrl } from "./appUrl.js";

export interface Db {
  query(text: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

export interface CheckoutSessionLike {
  id: string;
  payment_status: string | null;
  amount_total: number | null;
  currency: string | null;
  metadata?: Record<string, string> | null;
}

export type FulfilOutcome =
  | { outcome: "enrolled"; userId: string; courseId: string }
  | { outcome: "already_enrolled"; userId: string; courseId: string }
  | { outcome: "not_paid" }
  | { outcome: "ignored" }
  | { outcome: "mismatch"; reason: string };

export async function fulfilCheckoutSession(db: Db, session: CheckoutSessionLike): Promise<FulfilOutcome> {
  const courseId = session.metadata?.course_id;
  const userId = session.metadata?.user_id;
  // Sessions created elsewhere (for example the public /pay link) carry no course or user.
  if (!courseId || !userId) return { outcome: "ignored" };
  if (session.payment_status !== "paid") return { outcome: "not_paid" };

  const paidAmount = session.amount_total == null ? null : session.amount_total / 100;
  const paidCurrency = (session.currency || "").toUpperCase();

  const existing = await db.query(
    `SELECT id, user_id, course_id, amount, currency FROM course_payments WHERE gateway_transaction_id = $1 LIMIT 1`,
    [session.id]
  );
  let paymentId: string | null = null;
  let expectedAmount: number;
  let expectedCurrency: string;

  if (existing.rows.length > 0) {
    const p = existing.rows[0];
    if (p.user_id !== userId || p.course_id !== courseId) {
      logger.error("FULFIL mismatch: payment row belongs to another user or course", { session_id: session.id });
      return { outcome: "mismatch", reason: "owner" };
    }
    paymentId = p.id;
    expectedAmount = Number(p.amount);
    expectedCurrency = String(p.currency || "GBP").toUpperCase();
  } else {
    // The session was paid but our pending row is missing (for example the insert failed
    // after the session was created). Fall back to the course's current price.
    const course = await db.query(`SELECT price FROM courses WHERE id = $1`, [courseId]);
    if (course.rows.length === 0) return { outcome: "mismatch", reason: "course" };
    expectedAmount = Number(course.rows[0].price);
    expectedCurrency = "GBP";
  }

  if (paidAmount == null || Math.abs(paidAmount - expectedAmount) > 0.005 || paidCurrency !== expectedCurrency) {
    logger.error("FULFIL mismatch: amount or currency differs from the expected price", {
      session_id: session.id,
      paid: paidAmount,
      expected: expectedAmount,
      paid_currency: paidCurrency,
      expected_currency: expectedCurrency,
    });
    return { outcome: "mismatch", reason: "amount" };
  }

  if (paymentId) {
    await db.query(
      `UPDATE course_payments
         SET status = 'successful', gateway_amount = $1, gateway_currency = $2, updated_at = now()
       WHERE id = $3 AND status <> 'successful'`,
      [paidAmount, paidCurrency, paymentId]
    );
    // Mirror the card payment into the ledger so balances, receipts and refunds work for it too.
    const known = await db.query(`SELECT 1 FROM payment_transactions WHERE payment_id = $1 AND kind = 'payment' AND reference = $2`, [paymentId, session.id]);
    if (known.rows.length === 0) {
      const rec = await recordTransaction(db, { paymentId, kind: "payment", amount: paidAmount, method: "card", reference: session.id });
      if (!rec.ok) logger.error("FULFIL ledger entry failed", { session_id: session.id, reason: (rec as { message: string }).message });
    }
    await countDiscountUse(db, paymentId);
  } else {
    const reference = session.metadata?.reference || session.id;
    await db.query(
      `INSERT INTO course_payments (user_id, course_id, amount, currency, tx_ref, status, gateway_transaction_id, gateway_amount, gateway_currency)
       VALUES ($1, $2, $3, $4, $5, 'successful', $6, $3, $4)
       ON CONFLICT (tx_ref) DO NOTHING`,
      [userId, courseId, paidAmount, paidCurrency, reference, session.id]
    );
  }

  // A learner who chose a cohort gets a place in it if one is left. The payment has already been
  // taken, so a full or cancelled cohort never blocks the enrolment: they get the course, no cohort
  // seat, and an audit entry that tells staff to sort it out (move or refund).
  let cohortId: string | null = null;
  const requestedCohort = session.metadata?.cohort_id || null;
  if (requestedCohort) {
    const claim = await claimCohortSeat(db, requestedCohort, courseId, userId);
    if (claim === "ok") cohortId = requestedCohort;
    else {
      logger.warn("FULFIL: paid for a cohort that has no place", { session_id: session.id, cohort_id: requestedCohort, claim });
      await db.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details)
         VALUES ($1, 'system', 'cohort.seat_unavailable', 'cohort', $2, $3)`,
        [userId, requestedCohort, JSON.stringify({ course_id: courseId, session_id: session.id, reason: claim })]
      );
    }
  }

  const inserted = await db.query(
    `INSERT INTO enrollments (user_id, course_id, cohort_id) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, course_id) DO UPDATE
       SET status = 'active', cohort_id = COALESCE(EXCLUDED.cohort_id, enrollments.cohort_id),
           status_changed_at = now(), updated_at = now()
       WHERE enrollments.status IN ('pending','waitlisted','deferred','cancelled','transferred')
     RETURNING id`,
    [userId, courseId, cohortId]
  );

  if (inserted.rows.length === 0) return { outcome: "already_enrolled", userId, courseId };

  const course = await db.query(`SELECT title FROM courses WHERE id = $1`, [courseId]);
  const title = course.rows[0]?.title || "the course";
  await db.query(
    `INSERT INTO user_notifications (user_id, type, title, body, link) VALUES ($1, 'success', $2, $3, $4)`,
    [
      userId,
      "Payment confirmed: you're enrolled",
      `Your payment of £${paidAmount.toLocaleString()} GBP was successful. You are now enrolled in "${title}". Start learning today!`,
      `/course/${courseId}`,
    ]
  );
  await queueEmail(db, { userId, template: "enrolment_confirmation", vars: await courseVars(db, courseId, cohortId), link: `${appBaseUrl()}/course/${courseId}` });
  return { outcome: "enrolled", userId, courseId };
}
