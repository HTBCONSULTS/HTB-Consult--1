import { applyDiscount, balance, deriveStatus, round2, type PaymentStatus } from "./paymentRules.js";
import { availability } from "./cohortRules.js";
import { claimCohortSeat, lockCohort, type Db } from "./cohortSeat.js";
import { changeEnrolmentStatus, type OpFail } from "./enrolmentOps.js";
import { queueEmail, courseVars } from "./notify.js";
import { appBaseUrl } from "./appUrl.js";

export type PayMethod = "card" | "bank_transfer" | "manual" | "waived";
export type Actor = { id: string; role: string } | null | undefined;

const fail = (code: OpFail["code"], message: string): OpFail => ({ ok: false, code, message });
const symbol = (c: string) => (c === "GBP" ? "£" : c === "NGN" ? "₦" : `${c} `);
export const money = (n: number, c: string) => `${symbol(c)}${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

async function notify(db: Db, userId: string, type: string, title: string, body: string, link: string) {
  await db.query(`INSERT INTO user_notifications (user_id, type, title, body, link) VALUES ($1,$2,$3,$4,$5)`, [userId, type, title, body, link]);
}

/** Recomputes paid and refunded totals from the ledger and sets both status columns to match. */
export async function refreshPayment(db: Db, paymentId: string): Promise<{ status: PaymentStatus; paid: number; refunded: number; due: number }> {
  const { rows } = await db.query(
    `SELECT p.amount, p.payment_status, p.status AS legacy,
            COALESCE((SELECT sum(amount) FROM payment_transactions t WHERE t.payment_id = p.id AND t.kind = 'payment'), 0) AS paid,
            COALESCE((SELECT sum(amount) FROM payment_transactions t WHERE t.payment_id = p.id AND t.kind = 'refund'), 0) AS refunded
     FROM course_payments p WHERE p.id = $1 FOR UPDATE OF p`,
    [paymentId]
  );
  const r = rows[0];
  const due = Number(r.amount), paid = Number(r.paid), refunded = Number(r.refunded);
  const status = deriveStatus({ due, paid, refunded, waived: r.payment_status === "waived", failed: r.payment_status === "failed" });
  const legacy = status === "paid" || status === "waived" || status === "partially_paid" ? "successful" : status === "refunded" ? "refunded" : status === "failed" ? "failed" : "pending";
  await db.query(
    `UPDATE course_payments SET amount_paid = $2, amount_refunded = $3, payment_status = $4, status = $5, updated_at = now() WHERE id = $1`,
    [paymentId, paid, refunded, status, legacy]
  );
  return { status, paid, refunded, due };
}

async function loadSnapshot(db: Db, paymentId: string) {
  const { rows } = await db.query(
    `SELECT p.*, u.full_name, u.email, c.title AS course_title, c.reference AS course_reference,
            ch.name AS cohort_name, ch.reference AS cohort_reference, ch.start_date, ch.end_date, d.code AS discount_code
     FROM course_payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id
     LEFT JOIN cohorts ch ON ch.id = p.cohort_id LEFT JOIN discount_codes d ON d.id = p.discount_code_id
     WHERE p.id = $1`,
    [paymentId]
  );
  return rows[0];
}

type DocKind = "invoice" | "receipt" | "credit_note";
const SEQ: Record<DocKind, [string, string]> = { invoice: ["invoice_number_seq", "INV"], receipt: ["receipt_number_seq", "REC"], credit_note: ["credit_note_number_seq", "CN"] };

/** One invoice per payment and one receipt or credit note per transaction. Repeating the call returns the same document. */
export async function issueDocument(db: Db, paymentId: string, kind: DocKind, transactionId?: string): Promise<{ id: string; number: string }> {
  const existing = await db.query(
    kind === "invoice"
      ? `SELECT id, number FROM payment_documents WHERE payment_id = $1 AND kind = 'invoice'`
      : `SELECT id, number FROM payment_documents WHERE transaction_id = $1`,
    [kind === "invoice" ? paymentId : transactionId]
  );
  if (existing.rows[0]) return existing.rows[0];
  const p = await loadSnapshot(db, paymentId);
  const tx = transactionId ? (await db.query(`SELECT amount, method, reference, created_at FROM payment_transactions WHERE id = $1`, [transactionId])).rows[0] : null;
  const [seq, prefix] = SEQ[kind];
  const n = (await db.query(`SELECT nextval('${seq}') AS n`)).rows[0].n;
  const number = `${prefix}-${new Date().getUTCFullYear()}-${String(n).padStart(5, "0")}`;
  const data = {
    learner: { name: p.full_name, email: p.email },
    course: { title: p.course_title, reference: p.course_reference },
    cohort: p.cohort_name ? { name: p.cohort_name, reference: p.cohort_reference, start_date: p.start_date, end_date: p.end_date } : null,
    currency: p.currency,
    list_amount: Number(p.list_amount ?? p.amount),
    discount_amount: Number(p.discount_amount),
    discount_code: p.discount_code ?? null,
    amount_due: Number(p.amount),
    payment_reference: p.tx_ref,
    method: p.method,
    transaction: tx ? { amount: Number(tx.amount), method: tx.method, reference: tx.reference, date: tx.created_at } : null,
  };
  const ins = await db.query(
    `INSERT INTO payment_documents (kind, number, payment_id, transaction_id, user_id, data) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, number`,
    [kind, number, paymentId, transactionId ?? null, p.user_id, JSON.stringify(data)]
  );
  return ins.rows[0];
}

/** Counts a discount code once, the first time its payment settles. */
export async function countDiscountUse(db: Db, paymentId: string) {
  await db.query(
    `WITH claimed AS (UPDATE course_payments SET discount_counted = true WHERE id = $1 AND discount_counted = false AND discount_code_id IS NOT NULL RETURNING discount_code_id)
     UPDATE discount_codes SET used_count = used_count + 1 WHERE id IN (SELECT discount_code_id FROM claimed)`,
    [paymentId]
  );
}

export type RecordResult = { ok: true; transactionId: string; status: PaymentStatus; document: string; duplicate?: boolean } | OpFail;

/** Records money in or out. Payments cannot exceed the balance and refunds cannot exceed what was paid. */
export async function recordTransaction(
  db: Db,
  a: { paymentId: string; kind: "payment" | "refund"; amount: number; method: PayMethod; reference?: string; note?: string; actor?: Actor }
): Promise<RecordResult> {
  const amount = round2(a.amount);
  if (!(amount > 0)) return fail("invalid", "Enter an amount greater than zero.");
  const before = await db.query(`SELECT id, currency FROM course_payments WHERE id = $1`, [a.paymentId]);
  if (!before.rows[0]) return fail("not_found", "Payment not found");
  const reference = (a.reference ?? "").trim();
  if (reference) {
    // The same bank or card reference is never recorded twice, even after the balance has been cleared.
    const dup = await db.query(`SELECT t.id, d.number FROM payment_transactions t LEFT JOIN payment_documents d ON d.transaction_id = t.id WHERE t.payment_id = $1 AND t.kind = $2 AND t.reference = $3`, [a.paymentId, a.kind, reference]);
    if (dup.rows[0]) {
      const now = await refreshPayment(db, a.paymentId);
      return { ok: true, transactionId: dup.rows[0].id, status: now.status, document: dup.rows[0].number ?? "", duplicate: true };
    }
  }
  const cur = await refreshPayment(db, a.paymentId);
  if (a.kind === "payment" && amount > balance(cur.due, cur.paid) + 0.005) return fail("conflict", `That is more than the outstanding balance of ${money(balance(cur.due, cur.paid), before.rows[0].currency)}.`);
  if (a.kind === "refund" && amount > round2(cur.paid - cur.refunded) + 0.005) return fail("conflict", `You can refund at most ${money(round2(cur.paid - cur.refunded), before.rows[0].currency)}.`);
  const ins = await db.query(
    `INSERT INTO payment_transactions (payment_id, kind, amount, method, reference, note, recorded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,
    [a.paymentId, a.kind, amount, a.method, reference, a.note ?? "", a.actor?.id ?? null]
  );
  if (!ins.rows[0]) {
    const dup = await db.query(`SELECT t.id, d.number FROM payment_transactions t LEFT JOIN payment_documents d ON d.transaction_id = t.id WHERE t.payment_id = $1 AND t.kind = $2 AND t.reference = $3`, [a.paymentId, a.kind, reference]);
    return { ok: true, transactionId: dup.rows[0]?.id, status: cur.status, document: dup.rows[0]?.number ?? "", duplicate: true };
  }
  const after = await refreshPayment(db, a.paymentId);
  const doc = await issueDocument(db, a.paymentId, a.kind === "payment" ? "receipt" : "credit_note", ins.rows[0].id);
  if (a.kind === "payment") {
    const pay = (await db.query(`SELECT user_id, course_id, cohort_id, currency FROM course_payments WHERE id = $1`, [a.paymentId])).rows[0];
    await queueEmail(db, {
      userId: pay.user_id, template: "payment_confirmation",
      vars: { ...(await courseVars(db, pay.course_id, pay.cohort_id)), amount: money(amount, pay.currency), receipt: doc.number },
      link: `${appBaseUrl()}/document/${doc.id}`,
    });
  }
  return { ok: true, transactionId: ins.rows[0].id, status: after.status, document: doc.number };
}

/** Gives the learner their place: an active enrolment, in the chosen cohort when it still has room. */
export async function grantAccess(db: Db, paymentId: string): Promise<void> {
  const p = (await db.query(`SELECT user_id, course_id, cohort_id, method FROM course_payments WHERE id = $1`, [paymentId])).rows[0];
  if (!p) return;
  let cohortId: string | null = null;
  if (p.cohort_id) {
    const claim = await claimCohortSeat(db, p.cohort_id, p.course_id, p.user_id);
    if (claim === "ok") cohortId = p.cohort_id;
    else {
      await db.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, details) VALUES (NULL,'system','cohort.seat_unavailable','cohort',$1,$2)`,
        [p.cohort_id, JSON.stringify({ course_id: p.course_id, payment_id: paymentId, reason: claim })]
      );
    }
  }
  const up = await db.query(
    `INSERT INTO enrollments (user_id, course_id, cohort_id) VALUES ($1,$2,$3)
     ON CONFLICT (user_id, course_id) DO UPDATE
       SET status = 'active', cohort_id = COALESCE(EXCLUDED.cohort_id, enrollments.cohort_id), status_changed_at = now(), updated_at = now()
     WHERE enrollments.status <> 'active' RETURNING id`,
    [p.user_id, p.course_id, cohortId]
  );
  await countDiscountUse(db, paymentId);
  if (up.rows[0]) {
    const c = (await db.query(`SELECT title FROM courses WHERE id = $1`, [p.course_id])).rows[0];
    await notify(db, p.user_id, "success", "Payment confirmed: you're enrolled", `Your payment has been confirmed and you are enrolled in "${c?.title ?? "the course"}".`, `/course/${p.course_id}`);
    await queueEmail(db, { userId: p.user_id, template: "enrolment_confirmation", vars: await courseVars(db, p.course_id, cohortId), link: `${appBaseUrl()}/course/${p.course_id}` });
  }
}

export async function waivePayment(db: Db, paymentId: string, actor: Actor, note = ""): Promise<{ ok: true } | OpFail> {
  const cur = await db.query(`SELECT payment_status FROM course_payments WHERE id = $1 FOR UPDATE`, [paymentId]);
  if (!cur.rows[0]) return fail("not_found", "Payment not found");
  if (["paid", "partially_paid", "refunded"].includes(cur.rows[0].payment_status)) return fail("conflict", "Money has already been recorded on this payment.");
  await db.query(`UPDATE course_payments SET payment_status = 'waived', method = 'waived', note = $2 WHERE id = $1`, [paymentId, note]);
  await refreshPayment(db, paymentId);
  await grantAccess(db, paymentId);
  return { ok: true };
}

/** Marks an unpaid order failed or abandoned, releasing any held place. */
export async function failPayment(db: Db, paymentId: string, note = ""): Promise<{ ok: true; promoted: number } | OpFail> {
  const p = (await db.query(`SELECT user_id, course_id, payment_status FROM course_payments WHERE id = $1 FOR UPDATE`, [paymentId])).rows[0];
  if (!p) return fail("not_found", "Payment not found");
  if (p.payment_status !== "pending") return fail("conflict", "Only an unpaid order can be marked failed.");
  await db.query(`UPDATE course_payments SET payment_status = 'failed', note = $2 WHERE id = $1`, [paymentId, note]);
  await refreshPayment(db, paymentId);
  const e = (await db.query(`SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status = 'pending'`, [p.user_id, p.course_id])).rows[0];
  let promoted = 0;
  if (e) {
    const r = await changeEnrolmentStatus(db, { enrolmentId: e.id, action: "cancel", note: "Payment not received" });
    if (r.ok) promoted = r.promoted.length;
  }
  return { ok: true, promoted };
}

export type StartResult = { ok: true; paymentId: string; reference: string; amountDue: number; currency: string; listAmount: number; discount: number; invoice: string; settled: boolean } | OpFail;

/**
 * Creates the order for a course: applies a discount code, checks the cohort, writes the payment row and the
 * invoice. Bank transfers hold the learner's place until staff confirm the money; a fully discounted order settles at once.
 */
export async function startOrder(
  db: Db,
  a: { userId: string; courseId: string; cohortId?: string | null; currency: "GBP" | "NGN"; method: "card" | "bank_transfer"; discountCode?: string | null; now?: Date }
): Promise<StartResult> {
  const course = (await db.query(`SELECT id, title, price, price_ngn FROM courses WHERE id = $1 AND published = true`, [a.courseId])).rows[0];
  if (!course) return fail("not_found", "Course not found");
  const price = round2(Number(a.currency === "NGN" ? course.price_ngn : course.price));
  if (!(price > 0)) return fail("invalid", a.currency === "NGN" ? "This course has no Naira price. Choose GBP or contact us." : "This course is free.");

  const held = await db.query(`SELECT status FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status IN ('active','pending')`, [a.userId, a.courseId]);
  if (held.rows[0]) return fail("conflict", held.rows[0].status === "active" ? "You are already enrolled in this course." : "You already have a registration in progress for this course. Contact us if you need help.");

  if (a.cohortId) {
    const ch = await lockCohort(db, a.cohortId);
    if (!ch || ch.course_id !== a.courseId) return fail("invalid", "That cohort does not belong to this course.");
    const av = availability(ch, ch.taken, a.now);
    if (!av.canRegister) return fail("conflict", av.reason === "full" ? "This cohort is full. Join its waiting list instead." : "This cohort is not open for registration.");
  }

  let discount = 0, codeId: string | null = null;
  if (a.discountCode?.trim()) {
    const code = (await db.query(`SELECT * FROM discount_codes WHERE upper(code) = upper($1) FOR UPDATE`, [a.discountCode.trim()])).rows[0];
    if (!code) return fail("invalid", "That discount code was not recognised.");
    const r = applyDiscount(code, { price, currency: a.currency, courseId: a.courseId, now: a.now });
    if (!r.ok) return fail("invalid", (r as { message: string }).message);
    discount = r.discount; codeId = code.id;
  }
  const due = round2(price - discount);
  const reference = `HTB-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const ins = await db.query(
    `INSERT INTO course_payments (user_id, course_id, amount, currency, tx_ref, status, payment_status, method, list_amount, discount_amount, discount_code_id, cohort_id)
     VALUES ($1,$2,$3,$4,$5,'pending','pending',$6,$7,$8,$9,$10) RETURNING id`,
    [a.userId, a.courseId, due, a.currency, reference, a.method, price, discount, codeId, a.cohortId ?? null]
  );
  const paymentId = ins.rows[0].id;
  const invoice = await issueDocument(db, paymentId, "invoice");

  if (due === 0) {
    await db.query(`UPDATE course_payments SET payment_status = 'waived', method = 'waived', note = 'Fully discounted' WHERE id = $1`, [paymentId]);
    await refreshPayment(db, paymentId);
    await grantAccess(db, paymentId);
    return { ok: true, paymentId, reference, amountDue: 0, currency: a.currency, listAmount: price, discount, invoice: invoice.number, settled: true };
  }
  if (a.method === "bank_transfer") {
    // Hold the place while the transfer is verified.
    await db.query(
      `INSERT INTO enrollments (user_id, course_id, cohort_id, status) VALUES ($1,$2,$3,'pending')
       ON CONFLICT (user_id, course_id) DO UPDATE SET status = 'pending', cohort_id = EXCLUDED.cohort_id, status_changed_at = now(), updated_at = now()`,
      [a.userId, a.courseId, a.cohortId ?? null]
    );
  }
  return { ok: true, paymentId, reference, amountDue: due, currency: a.currency, listAmount: price, discount, invoice: invoice.number, settled: false };
}

/** Confirms money received (bank transfer or manual), then enrols the learner once the balance is cleared. */
export async function confirmPayment(db: Db, a: { paymentId: string; amount: number; method: "bank_transfer" | "manual"; reference?: string; note?: string; actor?: Actor }): Promise<RecordResult> {
  const r = await recordTransaction(db, { paymentId: a.paymentId, kind: "payment", amount: a.amount, method: a.method, reference: a.reference, note: a.note, actor: a.actor });
  if (r.ok && !r.duplicate && r.status === "paid") await grantAccess(db, a.paymentId);
  return r;
}

export async function refundPayment(db: Db, a: { paymentId: string; amount: number; reason: string; revokeAccess?: boolean; reference?: string; actor?: Actor }): Promise<RecordResult> {
  const pay = (await db.query(`SELECT method, user_id, course_id FROM course_payments WHERE id = $1`, [a.paymentId])).rows[0];
  if (!pay) return fail("not_found", "Payment not found");
  const r = await recordTransaction(db, { paymentId: a.paymentId, kind: "refund", amount: a.amount, method: pay.method === "waived" ? "manual" : pay.method, reference: a.reference, note: a.reason, actor: a.actor });
  if (r.ok && !r.duplicate && a.revokeAccess) {
    const e = (await db.query(`SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status IN ('active','pending')`, [pay.user_id, pay.course_id])).rows[0];
    if (e) await changeEnrolmentStatus(db, { enrolmentId: e.id, action: "cancel", note: "Refunded" });
  }
  return r;
}
