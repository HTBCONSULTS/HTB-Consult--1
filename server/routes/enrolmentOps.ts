import { Router } from "express";
import { pool } from "../db.js";
import { type AuthRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { recordAudit } from "../lib/audit.js";
import { failed, adminEnrol, changeEnrolmentStatus, transferCohort, type EnrolType, type StatusAction } from "../lib/enrolmentOps.js";
import { withTransaction } from "../lib/tx.js";
import { logger } from "../lib/logger.js";

const router = Router();
const manage = requirePermission("learners.manage");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES: EnrolType[] = ["manual", "complimentary", "sponsored", "standard"];
const ACTIONS: StatusAction[] = ["cancel", "withdraw", "defer", "reactivate"];
const httpFor = (code: string) => (code === "not_found" ? 404 : code === "invalid" ? 400 : 409);

// All enrolments, filterable by cohort, course or status.
router.get("/", manage, async (req, res) => {
  const { cohort_id, course_id, status } = req.query as Record<string, string | undefined>;
  if ([cohort_id, course_id].some((v) => v && !UUID.test(v))) return res.status(400).json({ error: "Invalid filter" });
  try {
    const { rows } = await pool.query(
      `SELECT e.id, e.status, e.enrol_type, e.sponsor_name, e.status_note, e.completion_status, e.enrolled_at, e.waitlisted_at,
              e.cohort_id, e.course_id, u.id AS user_id, u.full_name, u.email, c.title AS course_title, ch.name AS cohort_name
       FROM enrollments e JOIN users u ON u.id = e.user_id JOIN courses c ON c.id = e.course_id
       LEFT JOIN cohorts ch ON ch.id = e.cohort_id
       WHERE ($1::uuid IS NULL OR e.cohort_id = $1::uuid) AND ($2::uuid IS NULL OR e.course_id = $2::uuid)
         AND ($3::text IS NULL OR e.status = $3::text)
       ORDER BY e.enrolled_at DESC LIMIT 500`,
      [cohort_id ?? null, course_id ?? null, status ?? null]
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch enrolments" });
  }
});

// Enrol a learner by email: manual, complimentary or sponsored.
router.post("/", manage, async (req: AuthRequest, res) => {
  const { email, course_id, cohort_id, enrol_type, sponsor_name, note, force } = req.body ?? {};
  if (typeof email !== "string" || !UUID.test(String(course_id))) return res.status(400).json({ error: "email and course_id are required" });
  if (cohort_id && !UUID.test(String(cohort_id))) return res.status(400).json({ error: "Invalid cohort" });
  const type: EnrolType = TYPES.includes(enrol_type) ? enrol_type : "manual";
  try {
    const result = await withTransaction(pool, async (db) => {
      const u = await db.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [email.trim()]);
      if (!u.rows[0]) return { ok: false as const, code: "not_found" as const, message: "No account with that email. Ask the learner to sign up first." };
      return adminEnrol(db, { userId: u.rows[0].id, courseId: course_id, cohortId: cohort_id || null, enrolType: type, sponsorName: sponsor_name, force: !!force, note });
    });
    if (failed(result)) return res.status(httpFor(result.code)).json({ error: result.message });
    await recordAudit(pool, { actor: req.user, action: "enrolment.create", entityType: "enrolment", entityId: result.enrolmentId, details: { course_id, cohort_id: cohort_id ?? null, enrol_type: type, forced: !!force } });
    return res.status(201).json({ success: true, id: result.enrolmentId });
  } catch (err) {
    logger.error("Admin enrol failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Could not enrol the learner" });
  }
});

router.post("/:id/status", manage, async (req: AuthRequest, res) => {
  const pid = String(req.params.id);
  const { action, note } = req.body ?? {};
  if (!UUID.test(pid) || !ACTIONS.includes(action)) return res.status(400).json({ error: "Invalid request" });
  try {
    const result = await withTransaction(pool, (db) => changeEnrolmentStatus(db, { enrolmentId: pid, action, note: typeof note === "string" ? note.slice(0, 500) : "" }));
    if (failed(result)) return res.status(httpFor(result.code)).json({ error: result.message });
    await recordAudit(pool, { actor: req.user, action: `enrolment.${action}`, entityType: "enrolment", entityId: pid, details: { status: result.status, promoted_from_waitlist: result.promoted.length } });
    return res.json({ success: true, status: result.status, promoted: result.promoted.length });
  } catch (err) {
    logger.error("Enrolment status change failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Could not update the enrolment" });
  }
});

router.post("/:id/transfer", manage, async (req: AuthRequest, res) => {
  const pid = String(req.params.id);
  const { cohort_id, force } = req.body ?? {};
  if (!UUID.test(pid) || !UUID.test(String(cohort_id))) return res.status(400).json({ error: "Invalid request" });
  try {
    const result = await withTransaction(pool, (db) => transferCohort(db, { enrolmentId: pid, toCohortId: cohort_id, force: !!force }));
    if (failed(result)) return res.status(httpFor(result.code)).json({ error: result.message });
    await recordAudit(pool, { actor: req.user, action: "enrolment.transfer", entityType: "enrolment", entityId: pid, details: { to_cohort_id: cohort_id, forced: !!force, promoted_from_waitlist: result.promoted.length } });
    return res.json({ success: true });
  } catch (err) {
    logger.error("Enrolment transfer failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Could not transfer the learner" });
  }
});

export default router;
