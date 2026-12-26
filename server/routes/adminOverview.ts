import { Router } from "express";
import { pool } from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

/** One call for the admin home screen. Money comes from the payment ledger, never from course prices. */
router.get("/", requireAdmin, async (_req, res) => {
  try {
    const [people, money, owed, cohorts, attention, recentPayments] = await Promise.all([
      pool.query(`SELECT
          (SELECT count(*) FROM users)::int AS users,
          (SELECT count(*) FROM enrollments WHERE status = 'active')::int AS active_enrolments,
          (SELECT count(*) FROM enrollments WHERE status = 'waitlisted')::int AS waitlisted,
          (SELECT count(*) FROM enrollments WHERE completed = true AND status = 'active')::int AS completions,
          (SELECT count(*) FROM courses WHERE published = true)::int AS courses`),
      pool.query(`SELECT p.currency,
          COALESCE(sum(t.amount) FILTER (WHERE t.kind = 'payment'), 0) AS received,
          COALESCE(sum(t.amount) FILTER (WHERE t.kind = 'refund'), 0) AS refunded,
          COALESCE(sum(t.amount) FILTER (WHERE t.kind = 'payment' AND t.created_at >= date_trunc('month', now())), 0) AS received_this_month
        FROM payment_transactions t JOIN course_payments p ON p.id = t.payment_id GROUP BY p.currency ORDER BY p.currency`),
      pool.query(`SELECT currency, COALESCE(sum(GREATEST(amount - amount_paid, 0)), 0) AS outstanding, count(*)::int AS orders
        FROM course_payments WHERE payment_status IN ('pending','partially_paid') GROUP BY currency ORDER BY currency`),
      pool.query(`SELECT ch.id, ch.name, ch.start_date, ch.status, ch.capacity, ch.is_published, c.title AS course_title, ch.tutor_name,
          (SELECT count(*) FROM enrollments e WHERE e.cohort_id = ch.id AND e.status IN ('pending','active'))::int AS taken,
          (SELECT count(*) FROM enrollments e WHERE e.cohort_id = ch.id AND e.status = 'waitlisted')::int AS waiting
        FROM cohorts ch JOIN courses c ON c.id = ch.course_id
        WHERE ch.status IN ('upcoming','open','in_progress') ORDER BY ch.start_date NULLS LAST LIMIT 8`),
      pool.query(`SELECT
          (SELECT count(*) FROM communications WHERE status = 'failed')::int AS failed_emails,
          (SELECT count(*) FROM cohorts WHERE is_published = true AND status IN ('upcoming','open') AND tutor_name = '' AND tutor_id IS NULL)::int AS cohorts_without_tutor,
          (SELECT count(*) FROM course_payments WHERE payment_status = 'pending' AND method <> 'card' AND created_at < now() - interval '3 days')::int AS stale_transfers,
          (SELECT count(*) FROM site_testimonials WHERE published = true AND verified = false)::int AS unverified_testimonials,
          (SELECT count(*) FROM courses WHERE published = false AND status = 'draft')::int AS draft_courses`),
      pool.query(`SELECT p.id, p.amount, p.currency, p.payment_status, p.method, p.created_at, u.full_name, c.title AS course_title
        FROM course_payments p JOIN users u ON u.id = p.user_id JOIN courses c ON c.id = p.course_id ORDER BY p.created_at DESC LIMIT 6`),
    ]);
    // This table is created on demand by the programme pages, so it may not exist yet.
    const regs = await pool.query(`SELECT count(*)::int AS n FROM cybersecurity_interest_submissions WHERE created_at > now() - interval '7 days'`).then((r) => r.rows[0].n).catch(() => 0);
    attention.rows[0].new_registrations = regs;
    return res.json({ people: people.rows[0], money: money.rows, owed: owed.rows, cohorts: cohorts.rows, attention: attention.rows[0], recent_payments: recentPayments.rows });
  } catch {
    return res.status(500).json({ error: "Failed to build the overview" });
  }
});

export default router;
