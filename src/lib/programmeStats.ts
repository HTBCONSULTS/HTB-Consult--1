/** Groups courses, registrations and enrolments by programme (category) for the admin Programmes page. */
export interface ProgrammeFolder { key: string; label: string; aliases: string[] }
export interface CourseRow { id: string; title: string; category: string | null; price: number | string | null; price_ngn: number | string | null; published: boolean; is_locked?: boolean }
export interface EnrolmentRow { id?: string; user_id?: string; course_id: string; status?: string | null; enrolled_at?: string; email?: string; full_name?: string; progress?: number | null; completed?: boolean; courses?: { title?: string; category?: string | null } | null }
export interface InterestRow { id: string; full_name: string; email: string; country?: string; programme?: string | null; created_at: string }

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

/** Finds the programme a name belongs to, using its label and aliases. Returns the folder key or null. */
export function programmeKeyFor(name: string | null | undefined, folders: ProgrammeFolder[]): string | null {
  const n = norm(name);
  if (!n) return null;
  for (const f of folders) {
    if ([f.key, f.label, ...f.aliases].some((x) => norm(x) === n)) return f.key;
  }
  return null;
}

export interface ProgrammeSummary {
  key: string;
  label: string;
  courses: CourseRow[];
  publishedCourses: number;
  registered: InterestRow[];
  enrolments: EnrolmentRow[];
  enrolledActive: number;
  pending: number;
  needsPrice: number;
}

const isPaidCourse = (c: CourseRow) => Number(c.price) > 0 || Number(c.price_ngn) > 0;

export function summariseProgrammes(folders: ProgrammeFolder[], courses: CourseRow[], enrolments: EnrolmentRow[], interests: InterestRow[]): ProgrammeSummary[] {
  const byKey = new Map<string, ProgrammeSummary>();
  for (const f of folders) {
    byKey.set(f.key, { key: f.key, label: f.label, courses: [], publishedCourses: 0, registered: [], enrolments: [], enrolledActive: 0, pending: 0, needsPrice: 0 });
  }
  const courseKey = new Map<string, string>();
  for (const c of courses) {
    const k = programmeKeyFor(c.category, folders);
    if (!k) continue;
    courseKey.set(c.id, k);
    const s = byKey.get(k)!;
    s.courses.push(c);
    if (c.published) s.publishedCourses++;
    if (!isPaidCourse(c) && !c.is_locked) s.needsPrice++;
  }
  for (const e of enrolments) {
    const k = courseKey.get(e.course_id) ?? programmeKeyFor(e.courses?.category, folders);
    if (!k) continue;
    const s = byKey.get(k)!;
    s.enrolments.push(e);
    if ((e.status ?? "active") === "active") s.enrolledActive++;
    else if (e.status === "pending") s.pending++;
  }
  for (const i of interests) {
    const k = programmeKeyFor(i.programme, folders) ?? (i.programme ? null : "Cybersecurity & Information Security");
    if (!k || !byKey.has(k)) continue;
    byKey.get(k)!.registered.push(i);
  }
  return folders.map((f) => byKey.get(f.key)!);
}

/** Registered people who have not enrolled yet (matched by email), for follow-up. */
export function notYetEnrolled(s: ProgrammeSummary): InterestRow[] {
  const enrolled = new Set(s.enrolments.filter((e) => e.status !== "cancelled").map((e) => (e.email ?? "").toLowerCase()).filter(Boolean));
  return s.registered.filter((r) => !enrolled.has(r.email.toLowerCase()));
}

export function toCsv(rows: Record<string, string | number | null | undefined>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}
