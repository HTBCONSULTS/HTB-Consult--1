import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { fadeUp } from "@/lib/animations";
import AdminLayout from "@/components/AdminLayout";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMemo, useState } from "react";
import { Search, BookOpen, User, ChevronDown, ChevronUp, FolderOpen } from "lucide-react";
import { FOLDERS } from "@/lib/pathways";
import { programmeKeyFor } from "@/lib/programmeStats";

const OTHER = "Other courses";
const STATUSES = ["all", "active", "pending", "waitlisted", "cancelled"] as const;

const AdminEnrollments = () => {
  const [search, setSearch] = useState("");

  const { data: enrollments, isLoading } = useQuery({
    queryKey: ["admin-enrollments"],
    queryFn: () => api.get<any[]>("/api/admin/enrollments"),
  });

  const [programme, setProgramme] = useState("all");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const folders = useMemo(() => FOLDERS.map((f) => ({ key: f.key, label: f.label, aliases: f.aliases })), []);
  const programmeOf = (e: any) => programmeKeyFor(e.courses?.category, folders) ?? OTHER;

  // Everything except the programme filter, so the chip counts stay meaningful.
  const searched = useMemo(() => (enrollments || []).filter((e) => {
    const q = search.toLowerCase();
    const matches = (e.full_name || "").toLowerCase().includes(q) || (e.email || "").toLowerCase().includes(q) || (e.courses?.title || "").toLowerCase().includes(q);
    return matches && (status === "all" || (e.status ?? "active") === status);
  }), [enrollments, search, status]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of searched) m.set(programmeOf(e), (m.get(programmeOf(e)) ?? 0) + 1);
    return m;
  }, [searched, folders]);
  const filtered = searched.filter((e) => programme === "all" || programmeOf(e) === programme);
  const groups = useMemo(() => {
    const order = [...folders.map((f) => f.key), OTHER];
    const m = new Map<string, any[]>();
    for (const e of filtered) m.set(programmeOf(e), [...(m.get(programmeOf(e)) ?? []), e]);
    return order.filter((k) => m.has(k)).map((k) => ({ key: k, label: folders.find((f) => f.key === k)?.label ?? k, items: m.get(k)! }));
  }, [filtered, folders]);
  const chips = [...folders.map((f) => ({ key: f.key, label: f.label })), ...(counts.has(OTHER) ? [{ key: OTHER, label: OTHER }] : [])];

  const getInitials = (name: string | null, email: string) => {
    if (name) return name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
    return (email || "?")[0].toUpperCase();
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
          <h1 className="text-2xl font-serif font-bold text-foreground">Enrollments</h1>
          <p className="text-sm text-muted-foreground">{(enrollments || []).length} total enrollments</p>
        </motion.div>

        {/* Search */}
        <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={1} className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
          <Input
            placeholder="Search by name, email or course…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card border-border text-sm"
          />
        </motion.div>

        <div className="space-y-2">
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Programme">
            {[{ key: "all", label: "All programmes" }, ...chips].map((c) => {
              const n = c.key === "all" ? searched.length : counts.get(c.key) ?? 0;
              return (
                <button key={c.key} type="button" role="tab" aria-selected={programme === c.key} onClick={() => setProgramme(c.key)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${programme === c.key ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
                  {c.label} <span className="opacity-70">({n})</span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Enrolment status">
            {STATUSES.map((st) => (
              <button key={st} type="button" onClick={() => setStatus(st)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] capitalize ${status === st ? "bg-muted text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"}`}>
                {st === "all" ? "Any status" : st}
              </button>
            ))}
          </div>
        </div>

        <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={2} className="space-y-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)
          ) : filtered.length === 0 ? (
            <Card className="border-border bg-card">
              <CardContent className="p-8 text-center text-muted-foreground">
                {search || programme !== "all" || status !== "all" ? "No enrollments match these filters." : "No enrollments yet."}
              </CardContent>
            </Card>
          ) : (
            groups.map((g) => (
              <section key={g.key} className="space-y-2">
                {programme === "all" && (
                  <button type="button" onClick={() => setCollapsed({ ...collapsed, [g.key]: !collapsed[g.key] })} aria-expanded={!collapsed[g.key]} className="flex w-full items-center gap-2 pt-2 text-left">
                    <FolderOpen size={16} className="text-primary shrink-0" />
                    <h2 className="text-sm font-semibold text-foreground">{g.label}</h2>
                    <Badge variant="secondary" className="text-[10px]">{g.items.length}</Badge>
                    <span className="h-px flex-1 bg-border" />
                    {collapsed[g.key] ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronUp size={14} className="text-muted-foreground" />}
                  </button>
                )}
                {!(programme === "all" && collapsed[g.key]) && g.items.map((enrollment: any) => (
              <Card key={enrollment.id} className="border-border bg-card hover:border-primary/20 transition-colors">
                <CardContent className="p-4 flex items-center gap-4">
                  {/* User avatar */}
                  <div className="w-9 h-9 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                    {getInitials(enrollment.full_name, enrollment.email)}
                  </div>

                  {/* User + course info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <User size={12} className="text-muted-foreground shrink-0" />
                      <p className="text-sm font-semibold text-foreground truncate">
                        {enrollment.full_name || "Unnamed User"}
                      </p>
                      <span className="text-xs text-muted-foreground truncate hidden sm:block">
                        {enrollment.email}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <BookOpen size={12} className="text-muted-foreground shrink-0" />
                      <p className="text-xs text-muted-foreground truncate">
                        {enrollment.courses?.title || "Unknown Course"}
                      </p>
                      {enrollment.courses?.category && (
                        <span className="text-[10px] text-muted-foreground/60 hidden md:block">
                          · {enrollment.courses.category}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress + status */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">{enrollment.progress ?? 0}%</p>
                      <p className="text-[10px] text-muted-foreground">progress</p>
                    </div>
                    {enrollment.status && enrollment.status !== "active" && (
                      <Badge variant="secondary" className="text-[10px] capitalize">{enrollment.status}</Badge>
                    )}
                    {enrollment.completed ? (
                      <Badge className="bg-green-500/10 text-green-500 border-green-500/20 text-[10px]">Completed</Badge>
                    ) : (enrollment.progress ?? 0) > 0 ? (
                      <Badge variant="secondary" className="text-[10px]">In Progress</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] border-border">Not Started</Badge>
                    )}
                  </div>

                  {/* Date */}
                  <p className="text-xs text-muted-foreground shrink-0 hidden sm:block">
                    {new Date(enrollment.enrolled_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </CardContent>
              </Card>
                ))}
              </section>
            ))
          )}
        </motion.div>
      </div>
    </AdminLayout>
  );
};

export default AdminEnrollments;
