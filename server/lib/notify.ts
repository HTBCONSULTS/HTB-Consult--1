import { bodyToHtml, fillTemplate, wrapEmail } from "./templates.js";
import { appBaseUrl } from "./appUrl.js";
import { sendEmail } from "./email.js";
import { logger } from "./logger.js";
import type { Db } from "./cohortSeat.js";

type Vars = Record<string, string | number | null | undefined>;

/**
 * Writes an email into the communications queue. It never sends inline: the row is committed with the
 * business transaction and a background worker sends it, so a mail outage cannot undo an enrolment or payment.
 * `dedupe` makes the call safe to repeat (reminders). Returns false when nothing was queued.
 */
export async function queueEmail(db: Db, a: { userId: string; template: string; vars?: Vars; dedupe?: string; link?: string }): Promise<boolean> {
  try {
    const t = (await db.query(`SELECT subject, body, active FROM email_templates WHERE key = $1`, [a.template])).rows[0];
    if (!t || !t.active) return false;
    const u = (await db.query(`SELECT email, full_name FROM users WHERE id = $1`, [a.userId])).rows[0];
    if (!u?.email) return false;
    const vars: Vars = { name: (u.full_name || "there").split(" ")[0], link: a.link ?? appBaseUrl(), ...a.vars };
    const ins = await db.query(
      `INSERT INTO communications (user_id, email, template_key, kind, subject, body, link, dedupe_key)
       VALUES ($1,$2,$3,'automatic',$4,$5,$6,$7) ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING RETURNING id`,
      [a.userId, u.email, a.template, fillTemplate(t.subject, vars), fillTemplate(t.body, vars), a.link ?? null, a.dedupe ?? null]
    );
    return ins.rows.length > 0;
  } catch (err) {
    logger.error("queueEmail failed", { template: a.template, error: (err as Error).message });
    return false;
  }
}

/** Manual message from staff to one learner. Same queue, flagged manual and recorded against the sender. */
export async function queueManual(db: Db, a: { userId: string; subject: string; body: string; sentBy: string }): Promise<boolean> {
  const u = (await db.query(`SELECT email, full_name FROM users WHERE id = $1`, [a.userId])).rows[0];
  if (!u?.email) return false;
  const vars = { name: (u.full_name || "there").split(" ")[0] };
  await db.query(
    `INSERT INTO communications (user_id, email, kind, subject, body, sent_by) VALUES ($1,$2,'manual',$3,$4,$5)`,
    [a.userId, u.email, fillTemplate(a.subject, vars), fillTemplate(a.body, vars), a.sentBy]
  );
  await db.query(`INSERT INTO user_notifications (user_id, type, title, body) VALUES ($1,'info',$2,$3)`, [a.userId, fillTemplate(a.subject, vars), fillTemplate(a.body, vars).slice(0, 500)]);
  return true;
}

/** Variables describing a learner's course and cohort, for templates. */
export async function courseVars(db: Db, courseId: string, cohortId?: string | null): Promise<Vars> {
  const c = (await db.query(`SELECT title FROM courses WHERE id = $1`, [courseId])).rows[0];
  const ch = cohortId ? (await db.query(`SELECT name, start_date, session_days, session_time, timezone FROM cohorts WHERE id = $1`, [cohortId])).rows[0] : null;
  const d = ch?.start_date ? new Date(ch.start_date) : null;
  return {
    course: c?.title ?? "your course",
    cohort: ch ? ` (${ch.name})` : "",
    start_date: d ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}` : "to be confirmed",
    schedule: ch ? [ch.session_days, ch.session_time, ch.session_days || ch.session_time ? ch.timezone : ""].filter(Boolean).join(", ") || "to be confirmed" : "to be confirmed",
  };
}

type Pool = { query: Db["query"]; connect?: () => Promise<any> };

let sending = false;
/** Sends queued emails, a few at a time, retrying failures up to three times. */
export async function dispatchQueued(pool: Pool, limit = 20): Promise<number> {
  if (sending) return 0;
  sending = true;
  let done = 0;
  try {
    const { rows } = await pool.query(
      `SELECT id, email, subject, body, attempts FROM communications WHERE status = 'queued' AND attempts < 3 ORDER BY created_at LIMIT $1`, [limit]
    );
    for (const r of rows) {
      try {
        const sent = await sendEmail({ to: r.email, subject: r.subject, html: wrapEmail(r.subject, bodyToHtml(r.body)), text: r.body });
        await pool.query(`UPDATE communications SET status = $2, attempts = attempts + 1, sent_at = now(), error = NULL WHERE id = $1`, [r.id, sent ? "sent" : "not_configured"]);
        done++;
      } catch (err) {
        const attempts = r.attempts + 1;
        await pool.query(`UPDATE communications SET status = $2, attempts = $3, error = $4 WHERE id = $1`, [r.id, attempts >= 3 ? "failed" : "queued", attempts, String((err as Error).message).slice(0, 300)]);
      }
    }
  } catch (err) {
    logger.error("dispatchQueued failed", { error: (err as Error).message });
  } finally {
    sending = false;
  }
  return done;
}

/** Reminders that run on a timer: cohort starts in the next two days, and unpaid bank-transfer orders. */
export async function queueScheduledReminders(db: Db): Promise<{ classReminders: number; paymentReminders: number }> {
  let classReminders = 0, paymentReminders = 0;
  const cohorts = await db.query(
    `SELECT ch.id, ch.course_id FROM cohorts ch
     WHERE ch.is_published = true AND ch.status IN ('upcoming','open') AND ch.start_date >= CURRENT_DATE AND ch.start_date <= CURRENT_DATE + 2`
  );
  for (const ch of cohorts.rows) {
    const vars = await courseVars(db, ch.course_id, ch.id);
    const learners = await db.query(`SELECT user_id FROM enrollments WHERE cohort_id = $1 AND status = 'active'`, [ch.id]);
    for (const l of learners.rows) {
      if (await queueEmail(db, { userId: l.user_id, template: "class_reminder", vars, link: `${appBaseUrl()}/my-learning`, dedupe: `class_reminder:${ch.id}:${l.user_id}` })) classReminders++;
    }
  }
  const due = await db.query(
    `SELECT p.id, p.user_id, p.course_id, p.cohort_id, p.tx_ref, p.currency, p.amount, p.amount_paid,
            (SELECT d.id FROM payment_documents d WHERE d.payment_id = p.id AND d.kind = 'invoice') AS invoice_id,
            (SELECT count(*) FROM communications c WHERE c.dedupe_key LIKE 'payment_reminder:' || p.id || ':%')::int AS sent
     FROM course_payments p
     WHERE p.method = 'bank_transfer' AND p.payment_status IN ('pending','partially_paid') AND p.created_at < now() - interval '2 days'`
  );
  for (const p of due.rows) {
    if (p.sent >= 3) continue;
    const vars = await courseVars(db, p.course_id, p.cohort_id);
    const owed = Math.max(0, Number(p.amount) - Number(p.amount_paid));
    const sym = p.currency === "NGN" ? "₦" : "£";
    const bucket = Math.floor(Date.now() / 864e5 / 3);
    if (await queueEmail(db, {
      userId: p.user_id, template: "payment_reminder", dedupe: `payment_reminder:${p.id}:${bucket}`,
      vars: { ...vars, balance: `${sym}${owed.toLocaleString("en-GB", { minimumFractionDigits: 2 })}`, reference: p.tx_ref },
      link: p.invoice_id ? `${appBaseUrl()}/document/${p.invoice_id}` : `${appBaseUrl()}/my-payments`,
    })) paymentReminders++;
  }
  return { classReminders, paymentReminders };
}

export function startMailWorker(pool: Pool & { query: Db["query"] }) {
  const tick = async () => {
    try { await queueScheduledReminders(pool); } catch (e) { logger.error("Scheduled reminders failed", { error: (e as Error).message }); }
    await dispatchQueued(pool);
  };
  setInterval(() => { dispatchQueued(pool).catch(() => undefined); }, 30_000).unref();
  setInterval(() => { tick().catch(() => undefined); }, 30 * 60_000).unref();
  setTimeout(() => { tick().catch(() => undefined); }, 20_000).unref();
}
