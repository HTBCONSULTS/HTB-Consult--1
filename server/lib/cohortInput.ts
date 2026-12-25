import { COHORT_STATUSES, type CohortStatus } from "./cohortRules.js";

export interface CohortValues {
  course_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  registration_opens: string | null;
  registration_closes: string | null;
  session_days: string;
  session_time: string;
  timezone: string;
  tutor_id: string | null;
  tutor_name: string;
  capacity: number;
  delivery_method: string;
  meeting_url: string;
  venue: string;
  status: CohortStatus;
  is_published: boolean;
}

const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const dateOrNull = (v: unknown) => (v === undefined || v === null || v === "" ? null : (v as string));
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Validates and normalises a cohort from a request body. Returns an error message or clean values. */
export function parseCohortInput(body: Record<string, unknown>, existing?: Partial<CohortValues>): { error: string } | { values: CohortValues } {
  const pick = <K extends keyof CohortValues>(key: K, fallback: CohortValues[K]): unknown =>
    body[key] !== undefined ? body[key] : existing?.[key] ?? fallback;

  const course_id = text(pick("course_id", ""));
  const name = text(pick("name", ""));
  if (!course_id) return { error: "Choose the course this cohort belongs to" };
  if (!name) return { error: "Give the cohort a name" };

  const dates = {
    start_date: dateOrNull(pick("start_date", null)),
    end_date: dateOrNull(pick("end_date", null)),
    registration_opens: dateOrNull(pick("registration_opens", null)),
    registration_closes: dateOrNull(pick("registration_closes", null)),
  };
  for (const [key, value] of Object.entries(dates)) {
    if (value !== null && !isDate(value)) return { error: `${key.replace(/_/g, " ")} must be a date like 2027-02-15` };
  }
  if (dates.start_date && dates.end_date && dates.end_date < dates.start_date) return { error: "The end date cannot be before the start date" };
  if (dates.registration_opens && dates.registration_closes && dates.registration_closes < dates.registration_opens) {
    return { error: "Registration cannot close before it opens" };
  }

  const capacity = Number(pick("capacity", 0));
  if (!Number.isInteger(capacity) || capacity < 0) return { error: "Capacity must be a whole number, or 0 for no limit" };

  const status = String(pick("status", "upcoming")) as CohortStatus;
  if (!COHORT_STATUSES.includes(status)) return { error: "Status must be upcoming, open, in_progress, completed or cancelled" };

  const tutor = pick("tutor_id", null);

  return {
    values: {
      course_id,
      name,
      ...dates,
      session_days: text(pick("session_days", "")),
      session_time: text(pick("session_time", "")),
      timezone: text(pick("timezone", "Africa/Lagos")) || "Africa/Lagos",
      tutor_id: tutor ? String(tutor) : null,
      tutor_name: text(pick("tutor_name", "")),
      capacity,
      delivery_method: text(pick("delivery_method", "")),
      meeting_url: text(pick("meeting_url", "")),
      venue: text(pick("venue", "")),
      status,
      is_published: Boolean(pick("is_published", false)),
    },
  };
}
