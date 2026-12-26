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
