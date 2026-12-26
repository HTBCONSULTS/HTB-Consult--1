import { availability } from "./cohortRules.js";
import { lockCohort, type Db } from "./cohortSeat.js";
import { queueEmail, courseVars } from "./notify.js";
import { appBaseUrl } from "./appUrl.js";

export type EnrolType = "standard" | "complimentary" | "sponsored" | "manual";

export interface OpFail { ok: false; code: "not_found" | "invalid" | "conflict"; message: string }
export type OpResult<T = object> = ({ ok: true } & T) | OpFail;
export const failed = (r: { ok: boolean }): r is OpFail => !r.ok;

interface EnrolmentRow {
  id: string; user_id: string; course_id: string; cohort_id: string | null; status: string; price: string | number | null; title: string;
}

async function loadEnrolment(db: Db, id: string): Promise<EnrolmentRow | null> {
  const { rows } = await db.query(
    `SELECT e.id, e.user_id, e.course_id, e.cohort_id, e.status, c.price, c.title
     FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.id = $1 FOR UPDATE OF e`,
    [id]
  );
  return rows[0] ?? null;
}

async function notify(db: Db, userId: string, type: string, title: string, body: string, link: string) {
  await db.query(`INSERT INTO user_notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5)`, [userId, type, title, body, link]);
}

/**
 * Offers freed places to the waiting list, oldest first. Free courses go straight to active; paid courses
 * become pending (the place is held and staff or the payment step confirms it). Call inside a transaction.
 */
export async function promoteWaitlist(db: Db, cohortId: string | null): Promise<string[]> {
  if (!cohortId) return [];
  const cohort = await lockCohort(db, cohortId);
  if (!cohort || cohort.status === "cancelled" || cohort.status === "completed") return [];
  let room = cohort.capacity === 0 ? Number.MAX_SAFE_INTEGER : cohort.capacity - cohort.taken;
  const promoted: string[] = [];
  while (room > 0) {
    const { rows } = await db.query(
      `SELECT e.id, e.user_id, e.course_id, c.price, c.title FROM enrollments e JOIN courses c ON c.id = e.course_id
       WHERE e.cohort_id = $1 AND e.status = 'waitlisted' ORDER BY e.waitlisted_at NULLS LAST, e.enrolled_at LIMIT 1 FOR UPDATE OF e`,
      [cohortId]
    );
    const next = rows[0];
    if (!next) break;
    const paid = Number(next.price) > 0;
    await db.query(
      `UPDATE enrollments SET status = $2, waitlisted_at = NULL, status_changed_at = now(), updated_at = now() WHERE id = $1`,
      [next.id, paid ? "pending" : "active"]
    );
    await notify(
      db, next.user_id, "success", "A place is available",
      paid ? `A place has opened in "${next.title}". Complete your registration to confirm it.` : `You now have a place on "${next.title}".`,
      `/course/${next.course_id}`
    );
    await queueEmail(db, {
      userId: next.user_id, template: paid ? "waitlist_offer" : "enrolment_confirmation",
      vars: await courseVars(db, next.course_id, cohortId), link: `${appBaseUrl()}/course/${next.course_id}`,
    });
    promoted.push(next.id);
    room -= 1;
  }
  return promoted;
}

export async function joinWaitlist(db: Db, args: { userId: string; courseId: string; cohortId: string; now?: Date }): Promise<OpResult<{ position: number }>> {
  const cohort = await lockCohort(db, args.cohortId);
  if (!cohort || cohort.course_id !== args.courseId) return { ok: false, code: "not_found", message: "Cohort not found" };
  const a = availability(cohort, cohort.taken, args.now);
  if (a.reason !== "full") return { ok: false, code: "conflict", message: a.reason === "ok" ? "This cohort still has places. Register directly." : a.reason === "closed" || a.reason === "cancelled" || a.reason === "finished" ? "This cohort is no longer taking registrations." : "This cohort is not open yet." };
  const existing = await db.query(`SELECT id, status FROM enrollments WHERE user_id = $1 AND course_id = $2`, [args.userId, args.courseId]);
  const row = existing.rows[0];
  if (row && ["active", "pending", "waitlisted"].includes(row.status)) return { ok: false, code: "conflict", message: row.status === "waitlisted" ? "You are already on the waiting list." : "You are already enrolled in this course." };
  if (row) {
    await db.query(`UPDATE enrollments SET status = 'waitlisted', cohort_id = $2, waitlisted_at = now(), status_changed_at = now(), updated_at = now() WHERE id = $1`, [row.id, args.cohortId]);
  } else {
    await db.query(`INSERT INTO enrollments (user_id, course_id, cohort_id, status, waitlisted_at) VALUES ($1, $2, $3, 'waitlisted', now())`, [args.userId, args.courseId, args.cohortId]);
  }
  return { ok: true, position: await waitlistPosition(db, args.userId, args.cohortId) };
}

export async function waitlistPosition(db: Db, userId: string, cohortId: string): Promise<number> {
  const { rows } = await db.query(
    `SELECT count(*)::int AS ahead FROM enrollments o, enrollments me
     WHERE me.user_id = $1 AND me.cohort_id = $2 AND me.status = 'waitlisted'
       AND o.cohort_id = $2 AND o.status = 'waitlisted' AND o.waitlisted_at <= me.waitlisted_at`,
    [userId, cohortId]
  );
  return rows[0]?.ahead ?? 0;
}

export type StatusAction = "cancel" | "withdraw" | "defer" | "reactivate";

/**
 * Cancel, withdraw or defer release the learner's place (and offer it to the waiting list); reactivate
 * restores access. Enrolment status stays separate from payment status, so nothing here touches payments.
 */
export async function changeEnrolmentStatus(db: Db, args: { enrolmentId: string; action: StatusAction; note?: string }): Promise<OpResult<{ status: string; promoted: string[] }>> {
  const e = await loadEnrolment(db, args.enrolmentId);
  if (!e) return { ok: false, code: "not_found", message: "Enrolment not found" };
  const target = args.action === "defer" ? "deferred" : args.action === "reactivate" ? "active" : "cancelled";
  if (e.status === target) return { ok: false, code: "conflict", message: `Already ${target}.` };

  if (target === "active" && e.cohort_id) {
    const cohort = await lockCohort(db, e.cohort_id);
    if (cohort && cohort.capacity > 0 && cohort.taken >= cohort.capacity && !["active", "pending"].includes(e.status)) {
      return { ok: false, code: "conflict", message: "The cohort is full. Move the learner to another cohort or free a place first." };
    }
  }
  const withdrawn = args.action === "withdraw";
  await db.query(
    `UPDATE enrollments SET status = $2, completion_status = CASE WHEN $3 THEN 'withdrawn' ELSE completion_status END,
            status_note = $4, status_changed_at = now(), waitlisted_at = NULL, updated_at = now() WHERE id = $1`,
    [e.id, target, withdrawn, args.note ?? ""]
  );
  const freed = ["active", "pending"].includes(e.status) && target !== "active";
  const promoted = freed ? await promoteWaitlist(db, e.cohort_id) : [];
  if (target !== "active") {
    await notify(db, e.user_id, "info", args.action === "defer" ? "Enrolment deferred" : "Enrolment ended",
      args.action === "defer" ? `Your enrolment in "${e.title}" has been deferred.` : `Your enrolment in "${e.title}" has been ${withdrawn ? "recorded as withdrawn" : "cancelled"}.`, `/course/${e.course_id}`);
  }
  return { ok: true, status: target, promoted };
}

export async function transferCohort(db: Db, args: { enrolmentId: string; toCohortId: string; force?: boolean; now?: Date }): Promise<OpResult<{ promoted: string[] }>> {
  const e = await loadEnrolment(db, args.enrolmentId);
  if (!e) return { ok: false, code: "not_found", message: "Enrolment not found" };
  if (e.cohort_id === args.toCohortId) return { ok: false, code: "conflict", message: "The learner is already in that cohort." };
  if (!["active", "pending", "deferred"].includes(e.status)) return { ok: false, code: "conflict", message: "Only active, pending or deferred enrolments can be transferred." };
  const to = await lockCohort(db, args.toCohortId);
  if (!to || to.course_id !== e.course_id) return { ok: false, code: "invalid", message: "That cohort belongs to a different course." };
  if (!args.force) {
    const a = availability(to, to.taken, args.now);
    if (!a.canRegister) return { ok: false, code: "conflict", message: a.reason === "full" ? "The target cohort is full." : "The target cohort is not open for registration." };
  } else if (to.status === "cancelled" || to.status === "completed") {
    return { ok: false, code: "conflict", message: "The target cohort is cancelled or finished." };
  }
  const nextStatus = e.status === "deferred" ? "active" : e.status;
  await db.query(`UPDATE enrollments SET cohort_id = $2, status = $3, status_changed_at = now(), updated_at = now() WHERE id = $1`, [e.id, args.toCohortId, nextStatus]);
  const promoted = ["active", "pending"].includes(e.status) ? await promoteWaitlist(db, e.cohort_id) : [];
  await notify(db, e.user_id, "info", "Cohort changed", `You have been moved to a different cohort of "${e.title}".`, `/course/${e.course_id}`);
  return { ok: true, promoted };
}

/** Staff enrolment: manual, complimentary or sponsored. Reactivates an ended enrolment instead of failing on the unique key. */
export async function adminEnrol(
  db: Db,
  args: { userId: string; courseId: string; cohortId?: string | null; enrolType: EnrolType; sponsorName?: string; force?: boolean; note?: string }
): Promise<OpResult<{ enrolmentId: string }>> {
  if (args.cohortId) {
    const cohort = await lockCohort(db, args.cohortId);
    if (!cohort || cohort.course_id !== args.courseId) return { ok: false, code: "invalid", message: "That cohort does not belong to this course." };
    if (cohort.status === "cancelled" || cohort.status === "completed") return { ok: false, code: "conflict", message: "That cohort is cancelled or finished." };
    const own = await db.query(`SELECT 1 FROM enrollments WHERE user_id = $1 AND cohort_id = $2 AND status IN ('active','pending')`, [args.userId, args.cohortId]);
    const taken = cohort.taken - (own.rows.length ? 1 : 0);
    if (!args.force && cohort.capacity > 0 && taken >= cohort.capacity) return { ok: false, code: "conflict", message: "The cohort is full. Use the override or choose another cohort." };
  }
  const existing = await db.query(`SELECT id, status FROM enrollments WHERE user_id = $1 AND course_id = $2 FOR UPDATE`, [args.userId, args.courseId]);
  const row = existing.rows[0];
  if (row && row.status === "active") return { ok: false, code: "conflict", message: "This learner is already enrolled." };
  const sponsor = args.enrolType === "sponsored" ? (args.sponsorName ?? "").trim() : "";
  if (args.enrolType === "sponsored" && !sponsor) return { ok: false, code: "invalid", message: "Name the sponsor for a sponsored place." };
  let id: string;
  if (row) {
    await db.query(
      `UPDATE enrollments SET status = 'active', cohort_id = $2, enrol_type = $3, sponsor_name = $4, status_note = $5,
              waitlisted_at = NULL, status_changed_at = now(), updated_at = now() WHERE id = $1`,
      [row.id, args.cohortId ?? null, args.enrolType, sponsor, args.note ?? ""]
    );
    id = row.id;
  } else {
    const ins = await db.query(
      `INSERT INTO enrollments (user_id, course_id, cohort_id, enrol_type, sponsor_name, status_note) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [args.userId, args.courseId, args.cohortId ?? null, args.enrolType, sponsor, args.note ?? ""]
    );
    id = ins.rows[0].id;
  }
  const c = await db.query(`SELECT title FROM courses WHERE id = $1`, [args.courseId]);
  await queueEmail(db, { userId: args.userId, template: "enrolment_confirmation", vars: await courseVars(db, args.courseId, args.cohortId ?? null), link: `${appBaseUrl()}/course/${args.courseId}` });
  await notify(db, args.userId, "success", "Enrolment confirmed", `You have been enrolled in "${c.rows[0]?.title ?? "the course"}". You can now access it.`, `/course/${args.courseId}`);
  return { ok: true, enrolmentId: id };
}
