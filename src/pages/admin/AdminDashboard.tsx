import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Award, BookOpen, CalendarDays, Clock, CreditCard, Users } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatMoney, STATUS_LABEL } from "@/lib/money";
import { formatDate } from "@/hooks/use-cohorts";

interface Overview {
  people: { users: number; active_enrolments: number; waitlisted: number; completions: number; courses: number };
  money: { currency: string; received: string; refunded: string; received_this_month: string }[];
  owed: { currency: string; outstanding: string; orders: number }[];
  cohorts: { id: string; name: string; start_date: string | null; status: string; capacity: number; is_published: boolean; course_title: string; tutor_name: string; taken: number; waiting: number }[];
  attention: { failed_emails: number; cohorts_without_tutor: number; stale_transfers: number; unverified_testimonials: number; draft_courses: number; new_registrations: number };
  recent_payments: { id: string; amount: string; currency: string; payment_status: keyof typeof STATUS_LABEL; method: string; created_at: string; full_name: string; course_title: string }[];
}

const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };

function Panel({ title, action, children }: { title: string; action?: { to: string; label: string }; children: React.ReactNode }) {
  return (
    <motion.section variants={item} className="border border-border bg-card">
      <header className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
        {action && <Link to={action.to} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">{action.label}<ArrowRight size={12} /></Link>}
      </header>
      <div className="p-5">{children}</div>
    </motion.section>
  );
}

export default function AdminDashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["admin-overview"], queryFn: () => api.get<Overview>("/api/admin/overview"), refetchInterval: 60_000 });
  const a = data?.attention;
  const todo = a ? [
    { n: a.stale_transfers, text: "unpaid payments older than 3 days", to: "/admin/finance" },
    { n: a.failed_emails, text: "emails failed to send", to: "/admin/communications" },
    { n: a.cohorts_without_tutor, text: "open cohorts without a tutor", to: "/admin/cohorts" },
    { n: a.new_registrations, text: "programme registrations this week", to: "/admin/cybersecurity-interests" },
    { n: a.unverified_testimonials, text: "published testimonials not verified (hidden)", to: "/admin/content" },
    { n: a.draft_courses, text: "draft courses", to: "/admin/courses" },
  ].filter((t) => t.n > 0) : [];

  const tiles = data ? [
    { label: "Learners", value: data.people.users, icon: Users },
    { label: "Active enrolments", value: data.people.active_enrolments, icon: BookOpen },
    { label: "On waiting lists", value: data.people.waitlisted, icon: Clock },
    { label: "Completions", value: data.people.completions, icon: Award },
  ] : [];

  return (
    <AdminLayout>
      <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }} className="space-y-6">
        <motion.header variants={item} className="flex items-end justify-between gap-3">
          <div><h1 className="text-2xl font-serif font-bold">Overview</h1><p className="text-sm text-muted-foreground">What needs attention at HTB Academy today.</p></div>
          <Link to="/admin/analytics" className="text-sm text-primary hover:underline">Site analytics</Link>
        </motion.header>

        {isLoading || !data ? <Skeleton className="h-64 w-full" /> : (
          <>
            <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {tiles.map((t, i) => (
                <div key={t.label} className="relative overflow-hidden border border-border bg-card p-4 sm:p-5 halo-hover">
                  <span className="absolute top-0 left-5 h-[3px] w-10 bg-[#c8a65a]" />
                  <span className={`icon-chip delay-${i % 4}`}><t.icon size={18} /></span>
                  <p className="mt-4 text-3xl font-semibold tabular-nums">{t.value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t.label}</p>
                </div>
              ))}
            </motion.div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Panel title="Needs attention">
                  {todo.length === 0 ? <p className="text-sm text-muted-foreground">Nothing needs attention.</p> : (
                    <ul className="divide-y divide-border">{todo.map((t) => (
                      <li key={t.text}><Link to={t.to} className="group flex items-center justify-between py-2.5 text-sm">
                        <span className="inline-flex items-center gap-2"><AlertTriangle size={14} className="text-primary" /><b className="tabular-nums">{t.n}</b> {t.text}</span>
                        <ArrowRight size={14} className="text-muted-foreground group-hover:text-primary" /></Link></li>
                    ))}</ul>
                  )}
                </Panel>

                <Panel title="Upcoming cohorts" action={{ to: "/admin/cohorts", label: "Manage cohorts" }}>
                  {data.cohorts.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming cohorts. <Link className="text-primary hover:underline" to="/admin/cohorts">Create one</Link>.</p> : (
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Cohort</th><th className="pb-2 font-medium">Starts</th><th className="pb-2 font-medium text-right">Places</th><th className="pb-2 font-medium text-right">Waiting</th></tr></thead>
                      <tbody className="divide-y divide-border">{data.cohorts.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5"><span className="font-medium">{c.name}</span><span className="block text-xs text-muted-foreground">{c.course_title}{c.is_published ? "" : " · draft"}</span></td>
                          <td className="py-2.5 tabular-nums"><span className="inline-flex items-center gap-1"><CalendarDays size={12} className="text-muted-foreground" />{formatDate(c.start_date)}</span></td>
                          <td className="py-2.5 text-right tabular-nums">{c.taken}{c.capacity > 0 ? ` / ${c.capacity}` : ""}</td>
                          <td className="py-2.5 text-right tabular-nums">{c.waiting}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  )}
                </Panel>
              </div>

              <div className="space-y-6">
                <Panel title="Money" action={{ to: "/admin/finance", label: "Finance" }}>
                  {data.money.length === 0 ? <p className="text-sm text-muted-foreground">No payments recorded yet.</p> : (
                    <ul className="space-y-4">{data.money.map((m) => (
                      <li key={m.currency}>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">{m.currency}</p>
                        <p className="text-2xl font-semibold tabular-nums">{formatMoney(Number(m.received) - Number(m.refunded), m.currency)}</p>
                        <p className="text-xs text-muted-foreground">net received · {formatMoney(Number(m.received_this_month), m.currency)} this month{Number(m.refunded) > 0 ? ` · ${formatMoney(Number(m.refunded), m.currency)} refunded` : ""}</p>
                      </li>
                    ))}</ul>
                  )}
                  {data.owed.length > 0 && (
                    <div className="mt-4 border-t border-border pt-3 text-sm">{data.owed.map((o) => <p key={o.currency}><b className="tabular-nums">{formatMoney(Number(o.outstanding), o.currency)}</b> <span className="text-muted-foreground">outstanding on {o.orders} order{o.orders === 1 ? "" : "s"}</span></p>)}</div>
                  )}
                </Panel>

                <Panel title="Recent payments" action={{ to: "/admin/finance", label: "All" }}>
                  {data.recent_payments.length === 0 ? <p className="text-sm text-muted-foreground"><CreditCard size={14} className="inline mr-1.5 text-primary" />No payments yet.</p> : (
                    <ul className="divide-y divide-border">{data.recent_payments.map((p) => (
                      <li key={p.id}>
                        <Link to={`/admin/finance?payment=${p.id}`} className="flex items-center justify-between gap-2 py-2 text-sm hover:bg-muted/40 rounded">
                          <span className="min-w-0"><span className="block truncate font-medium">{p.full_name}</span><span className="block truncate text-xs text-muted-foreground">{p.course_title}</span><span className="block text-[11px] text-muted-foreground">{new Date(p.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></span>
                          <span className="shrink-0 text-right"><span className="block tabular-nums">{formatMoney(Number(p.amount), p.currency)}</span><span className="block text-xs text-muted-foreground">{STATUS_LABEL[p.payment_status]}</span></span>
                        </Link>
                      </li>
                    ))}</ul>
                  )}
                </Panel>
                <Link to="/admin/users" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><Users size={14} />Manage learners and staff</Link>
              </div>
            </div>
          </>
        )}
      </motion.div>
    </AdminLayout>
  );
}
