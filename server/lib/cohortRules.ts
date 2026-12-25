/** Rules for cohort availability. Kept free of database code so they can be tested directly. */

export type CohortStatus = "upcoming" | "open" | "in_progress" | "completed" | "cancelled";
export type EffectiveStatus = CohortStatus | "full";

export const COHORT_STATUSES: readonly CohortStatus[] = ["upcoming", "open", "in_progress", "completed", "cancelled"];

/** Enrolment statuses that hold a place in a cohort. Waitlisted, deferred and cancelled ones do not. */
export const SEAT_HOLDING_STATUSES = ["pending", "active"] as const;

export interface CohortLike {
  status: CohortStatus;
  capacity: number;
  registration_opens?: string | null;
  registration_closes?: string | null;
}

export interface Availability {
  status: EffectiveStatus;
  spacesLeft: number | null; // null means no limit
  canRegister: boolean;
  reason: "ok" | "not_open" | "not_yet" | "closed" | "full" | "cancelled" | "finished";
}

const dayOnly = (d: string | Date) => (typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10));

export function availability(cohort: CohortLike, seatsTaken: number, now: Date = new Date()): Availability {
  const today = dayOnly(now);
  const spacesLeft = cohort.capacity > 0 ? Math.max(cohort.capacity - seatsTaken, 0) : null;
  const full = spacesLeft === 0;

  if (cohort.status === "cancelled") return { status: "cancelled", spacesLeft, canRegister: false, reason: "cancelled" };
  if (cohort.status === "completed" || cohort.status === "in_progress") {
    return { status: cohort.status, spacesLeft, canRegister: false, reason: "finished" };
  }
  if (cohort.status === "upcoming") return { status: "upcoming", spacesLeft, canRegister: false, reason: "not_open" };

  // status is "open"
  if (full) return { status: "full", spacesLeft, canRegister: false, reason: "full" };
  if (cohort.registration_opens && today < dayOnly(cohort.registration_opens)) {
    return { status: "open", spacesLeft, canRegister: false, reason: "not_yet" };
  }
  if (cohort.registration_closes && today > dayOnly(cohort.registration_closes)) {
    return { status: "open", spacesLeft, canRegister: false, reason: "closed" };
  }
  return { status: "open", spacesLeft, canRegister: true, reason: "ok" };
}

export const REASON_TEXT: Record<Availability["reason"], string> = {
  ok: "Registration is open",
  not_open: "Registration has not opened yet",
  not_yet: "Registration has not opened yet",
  closed: "Registration has closed",
  full: "This cohort is full",
  cancelled: "This cohort has been cancelled",
  finished: "This cohort is no longer taking registrations",
};
