import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, BookOpen, CalendarDays, CheckCircle2, CreditCard, Flame, Bell, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import SidebarLayout from "@/components/SidebarLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useEnrollments } from "@/hooks/use-enrollments";
import { useMyBookings } from "@/hooks/use-bookings";
import { formatDate, useMyCohorts, type MyCohort } from "@/hooks/use-cohorts";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";

interface DashStats { courses_in_progress: number; completed_courses: number; certificates_earned: number; completed_lessons: number; total_enrolled: number; active_days_30: number }
interface Note { id: string; type: string; title: string; desc: string; time: string; link?: string }
interface MyPayment { id: string; currency: string; balance: string; payment_status: string; course_title: string }

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const container = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };

const COHORT_STATE: Record<MyCohort["enrolment_status"], string> = { active: "Enrolled", pending: "Place held, payment due", waitlisted: "On the waiting list", deferred: "Deferred" };

function Panel({ title, action, children }: { title: string; action?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <motion.section variants={item} className="border border-border bg-card halo-hover">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold tracking-wide uppercase text-muted-foreground">{title}</h2>
        {action && <Link to={action.to} className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1">{action.label}<ArrowRight size={12} /></Link>}
      </header>
      <div className="p-5">{children}</div>
    </motion.section>
  );
}

const Empty = ({ text, to, cta }: { text: string; to?: string; cta?: string }) => (
  <div className="text-center py-6">
    <p className="text-sm text-muted-foreground">{text}</p>
    {to && cta && <Button asChild size="sm" className="mt-3"><Link to={to}>{cta}</Link></Button>}
  </div>
);

export default function Dashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate("/auth"); }, [loading, user, navigate]);

  const enrol = useEnrollments();
  const cohorts = useMyCohorts(!!user);
  const bookings = useMyBookings();
  const stats = useQuery({ queryKey: ["dashboard-stats"], enabled: !!user, queryFn: () => api.get<DashStats>("/api/dashboard/stats") });
  const payments = useQuery({ queryKey: ["my-payments"], enabled: !!user, queryFn: () => api.get<MyPayment[]>("/api/payments/mine") });
  const notes = useQuery({ queryKey: ["dash-notifications"], enabled: !!user, queryFn: () => api.get<Note[]>("/api/notifications") });

  const courses = (enrol.data ?? []) as { id: string; course_id: string; progress: number; completed: boolean; courses: { title: string; category: string } }[];
  const active = courses.filter((c) => !c.completed).sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0));
  const owing = (payments.data ?? []).filter((p) => ["pending", "partially_paid"].includes(p.payment_status) && Number(p.balance) > 0);
  const upcoming = (bookings.data ?? []).filter((b) => b.status !== "cancelled" && new Date(b.session_date) >= new Date(new Date().toDateString())).sort((a, b) => a.session_date.localeCompare(b.session_date)).slice(0, 3);
  const first = (user?.full_name ?? "").split(" ")[0] || "there";
  const s = stats.data;

  const tiles = [
    { icon: BookOpen, label: "In progress", value: s?.courses_in_progress },
    { icon: CheckCircle2, label: "Completed", value: s?.completed_courses },
    { icon: Award, label: "Certificates", value: s?.certificates_earned },
    { icon: Flame, label: "Active days (30)", value: s?.active_days_30 },
  ];

  return (
    <SidebarLayout>
      <motion.div variants={container} initial="hidden" animate="show" className="mx-auto max-w-6xl space-y-6 p-5 lg:p-8">
        <motion.header variants={item} className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
            <h1 className="mt-1 text-2xl lg:text-3xl font-serif font-bold">{greeting()}, {first}</h1>
          </div>
          <Button asChild variant="outline"><Link to="/courses">Browse courses</Link></Button>
        </motion.header>

        <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {tiles.map((t, i) => (
            <div key={t.label} className="bg-card border border-border p-4 sm:p-5 halo-hover relative overflow-hidden">
              <span className="absolute top-0 left-5 h-[3px] w-10 bg-[#c8a65a]" />
              <span className={`icon-chip delay-${i % 4}`}><t.icon size={18} /></span>
              <p className="mt-4 text-3xl font-semibold tabular-nums">{stats.isLoading ? <Skeleton className="h-8 w-10" /> : t.value ?? 0}</p>
              <p className="text-xs text-muted-foreground mt-1">{t.label}</p>
            </div>
          ))}
        </motion.div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Panel title="Continue learning" action={{ to: "/my-learning", label: "All my learning" }}>
              {enrol.isLoading ? <Skeleton className="h-24 w-full" /> : active.length === 0 ? (
                <Empty text={courses.length ? "You have completed all your courses." : "You are not enrolled in a course yet."} to="/courses" cta="Find a course" />
              ) : (
                <ul className="divide-y divide-border">
                  {active.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <Link to={`/course/${c.course_id}`} className="group flex items-center gap-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium group-hover:text-primary transition-colors">{c.courses.title}</p>
                          <p className="text-xs text-muted-foreground">{c.courses.category}</p>
                          <div className="mt-2 h-1 bg-muted" role="progressbar" aria-valuenow={c.progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
                            <div className="h-full bg-primary transition-all" style={{ width: `${c.progress ?? 0}%` }} />
                          </div>
                        </div>
                        <span className="text-xs tabular-nums text-muted-foreground shrink-0">{c.progress ?? 0}%</span>
                        <ArrowRight size={14} className="text-muted-foreground group-hover:text-primary transition-colors" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="My cohorts" action={{ to: "/training-calendar", label: "Training calendar" }}>
              {cohorts.isLoading ? <Skeleton className="h-24 w-full" /> : (cohorts.data ?? []).length === 0 ? (
                <Empty text="No cohort yet. Pick an intake from the training calendar." to="/training-calendar" cta="See upcoming cohorts" />
              ) : (
                <ul className="divide-y divide-border">
                  {cohorts.data!.map((c) => (
                    <li key={c.id} className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">{c.course_title} <span className="text-muted-foreground font-normal">· {c.name}</span></p>
                        <span className="border border-border px-2 py-0.5 text-[11px]">{COHORT_STATE[c.enrolment_status]}{c.enrolment_status === "waitlisted" && c.waitlist_position ? ` (#${c.waitlist_position})` : ""}</span>
                      </div>
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><CalendarDays size={12} />{formatDate(c.start_date)} to {formatDate(c.end_date)}</span>
                        {(c.session_days || c.session_time) && <span>{[c.session_days, c.session_time].filter(Boolean).join(", ")}</span>}
                        {c.tutor_name && <span>Tutor: {c.tutor_name}</span>}
                      </p>
                      {c.meeting_url && c.enrolment_status === "active" && (
                        <a href={c.meeting_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"><Video size={13} />Join class</a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <div className="space-y-6">
            <Panel title="Payments" action={{ to: "/my-payments", label: "Invoices and receipts" }}>
              {payments.isLoading ? <Skeleton className="h-12 w-full" /> : owing.length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground"><CreditCard size={15} className="text-primary" />Nothing outstanding.</p>
              ) : (
                <ul className="space-y-2">{owing.map((p) => (
                  <li key={p.id} className="text-sm"><span className="font-medium">{formatMoney(Number(p.balance), p.currency)}</span> <span className="text-muted-foreground">due for {p.course_title}</span></li>
                ))}</ul>
              )}
            </Panel>

            {upcoming.length > 0 && (
              <Panel title="Mentor sessions" action={{ to: "/mentors", label: "Mentors" }}>
                <ul className="divide-y divide-border">{upcoming.map((b) => (
                  <li key={b.id} className="py-2 text-sm flex items-center justify-between gap-2">
                    <span>{formatDate(b.session_date)} <span className="text-muted-foreground">{b.start_time?.slice(0, 5)}</span></span>
                    {b.meeting_link && <a href={b.meeting_link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">Join</a>}
                  </li>
                ))}</ul>
              </Panel>
            )}

            <Panel title="Updates" action={{ to: "/notifications", label: "All" }}>
              {notes.isLoading ? <Skeleton className="h-20 w-full" /> : (notes.data ?? []).length === 0 ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground"><Bell size={15} className="text-primary" />You are up to date.</p>
              ) : (
                <ul className="divide-y divide-border">{notes.data!.slice(0, 5).map((n) => (
                  <li key={n.id} className="py-2">
                    {n.link ? <Link to={n.link} className="text-sm font-medium hover:text-primary">{n.title}</Link> : <p className="text-sm font-medium">{n.title}</p>}
                    <p className="text-xs text-muted-foreground line-clamp-2">{n.desc}</p>
                  </li>
                ))}</ul>
              )}
            </Panel>
          </div>
        </div>
      </motion.div>
    </SidebarLayout>
  );
}
