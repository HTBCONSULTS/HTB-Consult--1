import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface Cohort {
  id: string;
  course_id: string;
  reference: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  registration_opens: string | null;
  registration_closes: string | null;
  session_days: string;
  session_time: string;
  timezone: string;
  tutor_id?: string | null;
  tutor_name: string;
  capacity: number;
  delivery_method: string;
  meeting_url?: string;
  venue: string;
  status: "upcoming" | "open" | "in_progress" | "completed" | "cancelled";
  is_published: boolean;
  seats_taken: number;
  course_title: string;
  course_category: string;
  course_reference: string | null;
  price: number;
  price_ngn: number | null;
  effective_status: "upcoming" | "open" | "full" | "in_progress" | "completed" | "cancelled";
  spaces_left: number | null;
  can_register: boolean;
  availability_note: string;
}

export function useCohorts(courseId?: string) {
  return useQuery({
    queryKey: ["cohorts", courseId ?? "all"],
    queryFn: () => api.get<Cohort[]>(`/api/cohorts${courseId ? `?course_id=${encodeURIComponent(courseId)}` : ""}`),
  });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "To be confirmed";
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function spacesText(c: Pick<Cohort, "effective_status" | "spaces_left" | "capacity">): string {
  if (c.effective_status === "full") return "Full";
  if (c.effective_status === "cancelled") return "Cancelled";
  if (c.spaces_left === null) return "Places available";
  return `${c.spaces_left} of ${c.capacity} places left`;
}

export const STATUS_LABEL: Record<Cohort["effective_status"], string> = {
  upcoming: "Upcoming",
  open: "Open for enrolment",
  full: "Full",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export type MyCohort = Cohort & { enrolment_status: "active" | "pending" | "waitlisted" | "deferred"; waitlist_position?: number };
export const useMyCohorts = (enabled = true) =>
  useQuery({ queryKey: ["cohorts", "mine"], enabled, queryFn: () => api.get<MyCohort[]>("/api/cohorts/mine") });

/** Length of a cohort from its start and end dates, e.g. "5 days" or "6 weeks". */
export function cohortDuration(c: Pick<Cohort, "start_date" | "end_date">): string | null {
  if (!c.start_date || !c.end_date) return null;
  const ms = Date.parse(c.end_date.slice(0, 10) + "T12:00:00Z") - Date.parse(c.start_date.slice(0, 10) + "T12:00:00Z");
  if (!Number.isFinite(ms) || ms < 0) return null;
  const days = Math.round(ms / 86400000) + 1;
  if (days < 14) return `${days} day${days === 1 ? "" : "s"}`;
  const weeks = Math.round(days / 7);
  return `${weeks} weeks`;
}

/** Fee line for a cohort: pounds and, where set, naira. A zero price is shown as Free. */
export function cohortFee(c: Pick<Cohort, "price" | "price_ngn">): string {
  const gbp = Number(c.price);
  if (!gbp && !c.price_ngn) return "Free";
  const parts: string[] = [];
  if (gbp > 0) parts.push(`£${gbp.toLocaleString("en-GB", { maximumFractionDigits: 2 })}`);
  if (c.price_ngn && Number(c.price_ngn) > 0) parts.push(`₦${Number(c.price_ngn).toLocaleString("en-NG")}`);
  return parts.join(" · ");
}
