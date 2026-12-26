import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, type AuthRequest } from "../middleware/auth.js";
import { requirePermission } from "../middleware/permissions.js";
import { recordAudit } from "../lib/audit.js";
import { availability, REASON_TEXT } from "../lib/cohortRules.js";
import { SEATS_TAKEN_SQL, enrolLearnerInCohort } from "../lib/cohortSeat.js";
import { parseCohortInput } from "../lib/cohortInput.js";
import { queueEmail, courseVars } from "../lib/notify.js";
import { appBaseUrl } from "../lib/appUrl.js";
import { failed, waitlistPosition, joinWaitlist } from "../lib/enrolmentOps.js";
import { withTransaction } from "../lib/tx.js";
import { logger } from "../lib/logger.js";

const COHORT_SELECT = `
  SELECT ch.*, ${SEATS_TAKEN_SQL} AS seats_taken,
         c.title AS course_title, c.category AS course_category, c.reference AS course_reference,
         c.price, c.price_ngn, c.skill_level, c.thumbnail_url
  FROM cohorts ch JOIN courses c ON c.id = ch.course_id`;

/** Adds the computed availability fields. The meeting link is only included when asked for. */
function present(row: any, opts: { withLink?: boolean } = {}) {
  const a = availability(row, row.seats_taken);
  const { meeting_url, tutor_id, ...rest } = row;
  return {
    ...rest,
    ...(opts.withLink ? { meeting_url, tutor_id } : {}),
    effective_status: a.status,
    spaces_left: a.spacesLeft,
    can_register: a.canRegister,
    availability_note: REASON_TEXT[a.reason],
  };
}

// ── Public ───────────────────────────────────────────────────────────────────
export const publicRouter = Router();

// Published cohorts of published courses. Meeting links are never included here.
publicRouter.get("/", async (req, res) => {
  const includePast = req.query.past === "1";
  const courseId = typeof req.query.course_id === "string" ? req.query.course_id : null;
  try {
    const { rows } = await pool.query(
      `${COHORT_SELECT}
       WHERE ch.is_published = true AND c.published = true AND ch.status <> 'cancelled'
         AND ($1::boolean OR ch.status IN ('upcoming','open','in_progress'))
         AND ($2::uuid IS NULL OR ch.course_id = $2::uuid)
       ORDER BY ch.start_date NULLS LAST, ch.name`,
      [includePast, courseId]
    );
    return res.json(rows.map((r) => present(r)));
  } catch (err) {
    logger.error("Cohorts: public list failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Failed to fetch cohorts" });
  }
});

// The signed-in learner's own cohorts, with the meeting link they need to join.
publicRouter.get("/mine", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query(
      `${COHORT_SELECT.replace("SELECT ch.*,", "SELECT ch.*, en.status AS enrolment_status,")} JOIN enrollments en ON en.cohort_id = ch.id
       WHERE en.user_id = $1 AND en.status IN ('pending','active','waitlisted','deferred')
       ORDER BY ch.start_date NULLS LAST`,
      [req.user!.id]
    );
    const out = [];
    for (const r of rows) {
      const item: Record<string, unknown> = present(r, { withLink: r.enrolment_status === "active" });
      item.enrolment_status = r.enrolment_status;
      if (r.enrolment_status === "waitlisted") item.waitlist_position = await waitlistPosition(pool, req.user!.id, r.id);
      out.push(item);
    }
    return res.json(out);
  } catch {
    return res.status(500).json({ error: "Failed to fetch your cohorts" });
  }
});

// A learner joins the waiting list of a full cohort; places are offered oldest first when one frees up.
publicRouter.post("/:id/waitlist", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query(`SELECT course_id FROM cohorts WHERE id = $1 AND is_published = true`, [String(req.params.id)]);
    if (!rows[0]) return res.status(404).json({ error: "Cohort not found" });
    const result = await withTransaction(pool, (db) => joinWaitlist(db, { userId: req.user!.id, courseId: rows[0].course_id, cohortId: String(req.params.id) }));
    if (failed(result)) return res.status(result.code === "not_found" ? 404 : 409).json({ error: result.message });
    return res.json({ success: true, position: result.position });
  } catch (err) {
    logger.error("Waitlist join failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Could not join the waiting list" });
  }
});

// Free courses only. Paid courses are enrolled through checkout.
publicRouter.post("/:id/enrol", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ch.course_id, c.price FROM cohorts ch JOIN courses c ON c.id = ch.course_id
       WHERE ch.id = $1 AND ch.is_published = true AND c.published = true`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: "Cohort not found" });
    if (Number(rows[0].price) > 0) return res.status(402).json({ error: "This cohort needs payment. Use checkout to register." });

    const result = await withTransaction(pool, (client) =>
      enrolLearnerInCohort(client, { userId: req.user!.id, courseId: rows[0].course_id, cohortId: String(req.params.id) })
    );
    switch (result.outcome) {
      case "enrolled":
      case "already_in_cohort":
        return res.json({ success: true, already: result.outcome === "already_in_cohort" });
      case "in_other_cohort":
        return res.status(409).json({ error: "You are already registered on another cohort of this course. Contact us to transfer." });
      case "unavailable":
        return res.status(409).json({ error: REASON_TEXT[result.availability.reason] });
      default:
        return res.status(404).json({ error: "Cohort not found" });
    }
  } catch (err) {
    logger.error("Cohorts: enrol failed", { error: (err as Error).message });
    return res.status(500).json({ error: "Could not register you for this cohort" });
  }
});

// ── Admin ────────────────────────────────────────────────────────────────────
export const adminRouter = Router();
const manage = requirePermission("cohorts.manage");

adminRouter.get("/", manage, async (req, res) => {
  const courseId = typeof req.query.course_id === "string" ? req.query.course_id : null;
  try {
    const { rows } = await pool.query(
      `${COHORT_SELECT} WHERE ($1::uuid IS NULL OR ch.course_id = $1::uuid)
       ORDER BY ch.start_date DESC NULLS FIRST, ch.name`,
      [courseId]
    );
    return res.json(rows.map((r) => present(r, { withLink: true })));
  } catch {
    return res.status(500).json({ error: "Failed to fetch cohorts" });
  }
});

adminRouter.get("/tutors", manage, async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT DISTINCT u.id, u.full_name, u.email FROM users u
       JOIN user_roles r ON r.user_id = u.id WHERE r.role IN ('instructor','mentor') ORDER BY u.full_name`
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch tutors" });
  }
});

adminRouter.get("/:id/learners", manage, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT e.id AS enrollment_id, e.status, e.enrol_type, e.sponsor_name, e.completion_status, e.enrolled_at, e.waitlisted_at, u.id AS user_id, u.full_name, u.email
       FROM enrollments e JOIN users u ON u.id = e.user_id
       WHERE e.cohort_id = $1 ORDER BY (e.status = 'waitlisted'), e.waitlisted_at NULLS LAST, e.enrolled_at`,
      [req.params.id]
    );
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: "Failed to fetch learners" });
  }
});

adminRouter.post("/", manage, async (req: AuthRequest, res) => {
  const parsed = parseCohortInput(req.body ?? {});
  if ("error" in parsed) return res.status(400).json({ error: parsed.error });
  const v = parsed.values;
  try {
    const { rows } = await pool.query(
      `INSERT INTO cohorts (course_id, name, start_date, end_date, registration_opens, registration_closes, session_days, session_time,
         timezone, tutor_id, tutor_name, capacity, delivery_method, meeting_url, venue, status, is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
      [v.course_id, v.name, v.start_date, v.end_date, v.registration_opens, v.registration_closes, v.session_days, v.session_time,
       v.timezone, v.tutor_id, v.tutor_name, v.capacity, v.delivery_method, v.meeting_url, v.venue, v.status, v.is_published]
    );
    await recordAudit(pool, { actor: req.user, action: "cohort.create", entityType: "cohort", entityId: rows[0].id,
      details: { name: v.name, course_id: v.course_id, status: v.status } });
    return res.json(rows[0]);
  } catch (err: any) {
    if (err.code === "23503") return res.status(400).json({ error: "That course or tutor does not exist" });
    return res.status(500).json({ error: "Failed to create cohort" });
  }
});

adminRouter.patch("/:id", manage, async (req: AuthRequest, res) => {
  try {
    const { rows: current } = await pool.query("SELECT * FROM cohorts WHERE id = $1", [req.params.id]);
    if (!current[0]) return res.status(404).json({ error: "Cohort not found" });
    const parsed = parseCohortInput(req.body ?? {}, current[0]);
    if ("error" in parsed) return res.status(400).json({ error: parsed.error });
    const v = parsed.values;
    const { rows } = await pool.query(
      `UPDATE cohorts SET course_id=$1, name=$2, start_date=$3, end_date=$4, registration_opens=$5, registration_closes=$6,
         session_days=$7, session_time=$8, timezone=$9, tutor_id=$10, tutor_name=$11, capacity=$12, delivery_method=$13,
         meeting_url=$14, venue=$15, status=$16, is_published=$17, updated_at=now()
       WHERE id=$18 RETURNING *`,
      [v.course_id, v.name, v.start_date, v.end_date, v.registration_opens, v.registration_closes, v.session_days, v.session_time,
       v.timezone, v.tutor_id, v.tutor_name, v.capacity, v.delivery_method, v.meeting_url, v.venue, v.status, v.is_published, req.params.id]
    );
    // Tell enrolled learners when anything about the schedule or joining details changed.
    const watched: [string, string][] = [["start_date", "Start date"], ["end_date", "End date"], ["session_days", "Training days"], ["session_time", "Session time"], ["timezone", "Timezone"], ["delivery_method", "Delivery"], ["venue", "Venue"], ["meeting_url", "Joining link"]];
    const day = (x: unknown) => (x instanceof Date ? `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}` : String(x ?? ""));
    const changes = watched.filter(([k]) => day(current[0][k]) !== day(rows[0][k])).map(([k, label]) => (k === "meeting_url" ? `${label}: updated, see your dashboard` : `${label}: ${day(rows[0][k]) || "to be confirmed"}`));
    if (changes.length && ["upcoming", "open", "in_progress"].includes(rows[0].status)) {
      const vars = { ...(await courseVars(pool, rows[0].course_id, rows[0].id)), details: changes.join("\n") };
      const learners = await pool.query("SELECT user_id FROM enrollments WHERE cohort_id = $1 AND status IN ('active','pending')", [rows[0].id]);
      for (const l of learners.rows) await queueEmail(pool, { userId: l.user_id, template: "schedule_change", vars, link: `${appBaseUrl()}/my-learning` });
    }
    await recordAudit(pool, { actor: req.user, action: "cohort.update", entityType: "cohort", entityId: String(req.params.id),
      details: { name: v.name, status: v.status, previousStatus: current[0].status, capacity: v.capacity } });
    return res.json(rows[0]);
  } catch (err: any) {
    if (err.code === "23503") return res.status(400).json({ error: "That course or tutor does not exist" });
    return res.status(500).json({ error: "Failed to update cohort" });
  }
});

// A cohort with learners is cancelled, not deleted, so their records stay intact.
adminRouter.delete("/:id", manage, async (req: AuthRequest, res) => {
  try {
    const { rows: used } = await pool.query("SELECT 1 FROM enrollments WHERE cohort_id = $1 LIMIT 1", [req.params.id]);
    if (used.length) return res.status(409).json({ error: "This cohort has learners. Set its status to Cancelled instead of deleting it." });
    const { rows } = await pool.query("DELETE FROM cohorts WHERE id = $1 RETURNING name", [req.params.id]);
    if (rows[0]) await recordAudit(pool, { actor: req.user, action: "cohort.delete", entityType: "cohort", entityId: String(req.params.id), details: { name: rows[0].name } });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: "Failed to delete cohort" });
  }
});
