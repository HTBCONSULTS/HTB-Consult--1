import { availability, SEAT_HOLDING_STATUSES, type Availability, type CohortStatus } from "./cohortRules.js";

export interface Db {
  query(text: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

const HOLDING = SEAT_HOLDING_STATUSES.map((s) => `'${s}'`).join(",");

/** SQL fragment: how many places a cohort row (aliased ch) has taken. */
export const SEATS_TAKEN_SQL = `(SELECT count(*) FROM enrollments e WHERE e.cohort_id = ch.id AND e.status IN (${HOLDING}))::int`;

interface LockedCohort {
  id: string;
  course_id: string;
  status: CohortStatus;
  capacity: number;
  registration_opens: string | null;
  registration_closes: string | null;
  taken: number;
}

/** Locks the cohort row until the surrounding transaction ends, so two people cannot take the last place. */
export async function lockCohort(db: Db, cohortId: string): Promise<LockedCohort | null> {
  const { rows } = await db.query(
    `SELECT ch.id, ch.course_id, ch.status, ch.capacity, ch.registration_opens, ch.registration_closes,
            ${SEATS_TAKEN_SQL} AS taken
     FROM cohorts ch WHERE ch.id = $1 FOR UPDATE OF ch`,
    [cohortId]
  );
  return rows[0] ?? null;
}

export type SeatClaim = "ok" | "full" | "invalid";

/**
 * Used after a payment has already been taken: only capacity and cancellation matter, because the
 * registration window may have closed while the learner was paying.
 */
export async function claimCohortSeat(db: Db, cohortId: string, courseId: string, userId?: string): Promise<SeatClaim> {
  const cohort = await lockCohort(db, cohortId);
  if (!cohort || cohort.course_id !== courseId || cohort.status === "cancelled" || cohort.status === "completed") return "invalid";
  let taken = cohort.taken;
  if (userId) {
    // A place already held for this learner (for example after a waiting-list promotion) does not count against them.
    const own = await db.query(
      `SELECT 1 FROM enrollments WHERE user_id = $1 AND cohort_id = $2 AND status IN (${HOLDING})`,
      [userId, cohortId]
    );
    if (own.rows.length) taken -= 1;
  }
  if (cohort.capacity > 0 && taken >= cohort.capacity) return "full";
  return "ok";
}

export type CohortEnrolOutcome =
  | { outcome: "enrolled" }
  | { outcome: "already_in_cohort" }
  | { outcome: "in_other_cohort" }
  | { outcome: "unavailable"; availability: Availability }
  | { outcome: "not_found" };

/** Full rules check plus the enrolment itself. Call inside a transaction. `force` is for administrators. */
export async function enrolLearnerInCohort(
  db: Db,
  args: { userId: string; courseId: string; cohortId: string; force?: boolean; now?: Date }
): Promise<CohortEnrolOutcome> {
  const cohort = await lockCohort(db, args.cohortId);
  if (!cohort || cohort.course_id !== args.courseId) return { outcome: "not_found" };

  const existing = await db.query(`SELECT id, cohort_id FROM enrollments WHERE user_id = $1 AND course_id = $2`, [args.userId, args.courseId]);
  if (existing.rows[0]?.cohort_id === args.cohortId) return { outcome: "already_in_cohort" };
  if (existing.rows[0]?.cohort_id) return { outcome: "in_other_cohort" };

  if (!args.force) {
    const a = availability(cohort, cohort.taken, args.now);
    if (!a.canRegister) return { outcome: "unavailable", availability: a };
  }

  if (existing.rows[0]) {
    // Already enrolled in the course without a cohort: attach them to this one.
    await db.query(`UPDATE enrollments SET cohort_id = $1, updated_at = now() WHERE id = $2`, [args.cohortId, existing.rows[0].id]);
  } else {
    await db.query(`INSERT INTO enrollments (user_id, course_id, cohort_id) VALUES ($1, $2, $3)`, [args.userId, args.courseId, args.cohortId]);
  }
  return { outcome: "enrolled" };
}
