import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, BookOpen, Check, Download, ExternalLink, Pencil, Search, ShieldCheck, Users, UserCheck, ClipboardList } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { fadeUp } from "@/lib/animations";
import AdminLayout from "@/components/AdminLayout";
import { api } from "@/lib/api";
import { FOLDERS } from "@/lib/pathways";
import { notYetEnrolled, summariseProgrammes, toCsv, type CourseRow, type EnrolmentRow, type InterestRow, type ProgrammeSummary } from "@/lib/programmeStats";

const fmtDate = (v?: string) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const priceLabel = (c: CourseRow) => {
  const gbp = Number(c.price) > 0 ? `£${Number(c.price).toLocaleString()}` : "";
  const ngn = Number(c.price_ngn) > 0 ? `₦${Number(c.price_ngn).toLocaleString()}` : "";
  return [gbp, ngn].filter(Boolean).join(" · ") || "Free";
};

function download(name: string, rows: Record<string, string | number | null | undefined>[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

/** One course row with inline GBP and NGN price editing. */
const CourseLine = ({ course, enrolled }: { course: CourseRow; enrolled: number }) => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [gbp, setGbp] = useState(String(Number(course.price) || ""));
  const [ngn, setNgn] = useState(course.price_ngn == null ? "" : String(course.price_ngn));
  const save = useMutation({
    mutationFn: () => api.patch(`/api/admin/courses/${course.id}`, { price: gbp === "" ? 0 : gbp, price_ngn: ngn }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-courses"] }); toast({ title: "Price saved", description: course.title }); setEditing(false); },
    onError: (e: Error) => toast({ title: "Could not save price", description: e.message, variant: "destructive" }),
  });
  const publish = useMutation({
    mutationFn: () => api.patch(`/api/admin/courses/${course.id}`, { published: !course.published, status: course.published ? "unpublished" : "published" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-courses"] }),
    onError: (e: Error) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });
  return (
    <Card className="border-border bg-card">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-sm text-foreground min-w-0 break-words">{course.title}</h3>
          {course.published ? <Badge className="bg-green-500/10 text-green-600 border-0 text-[10px]">Published</Badge> : <Badge variant="secondary" className="text-[10px]">Not published</Badge>}
          {course.is_locked && <Badge className="bg-amber-500/10 text-amber-600 border-0 text-[10px]">Locked</Badge>}
          <span className="text-xs text-muted-foreground ml-auto">{enrolled} enrolled</span>
        </div>
        {editing ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">Price (£)
              <Input inputMode="decimal" value={gbp} onChange={(e) => setGbp(e.target.value)} className="mt-1 h-9 w-28" placeholder="0" />
            </label>
            <label className="text-xs text-muted-foreground">Price (₦), optional
              <Input inputMode="decimal" value={ngn} onChange={(e) => setNgn(e.target.value)} className="mt-1 h-9 w-32" placeholder="none" />
            </label>
            <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending} className="gap-1"><Check size={14} /> {save.isPending ? "Saving" : "Save"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-sm font-semibold ${priceLabel(course) === "Free" && !course.is_locked ? "text-amber-600" : "text-foreground"}`}>{priceLabel(course)}</span>
            {priceLabel(course) === "Free" && !course.is_locked && <span className="text-[11px] text-amber-600">No price set</span>}
            <div className="ml-auto flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setEditing(true)}><Pencil size={13} /> Set price</Button>
              <Button size="sm" variant="outline" className="h-8" onClick={() => publish.mutate()} disabled={publish.isPending}>{course.published ? "Unpublish" : "Publish"}</Button>
              <Link to={`/course/${course.id}${course.published ? "" : "?preview=1"}`} target="_blank" rel="noopener noreferrer"><Button size="icon" variant="ghost" className="h-8 w-8" title="Preview"><ExternalLink size={14} /></Button></Link>
              <Link to="/admin/courses"><Button size="sm" variant="ghost" className="h-8">Full editor</Button></Link>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const Person = ({ name, email, meta, tag }: { name: string; email: string; meta?: string; tag?: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border bg-card px-4 py-3">
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium text-foreground truncate">{name || "(no name)"}</p>
      <a href={`mailto:${email}`} className="text-xs text-muted-foreground hover:text-primary break-all">{email}</a>
    </div>
    {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
    {tag}
  </div>
);

const Detail = ({ s, onBack }: { s: ProgrammeSummary; onBack: () => void }) => {
  const [q, setQ] = useState("");
  const match = (v: string) => !q.trim() || v.toLowerCase().includes(q.trim().toLowerCase());
  const perCourse = (id: string) => s.enrolments.filter((e) => e.course_id === id && e.status !== "cancelled").length;
  const people = s.enrolments.filter((e) => match(`${e.full_name} ${e.email} ${e.courses?.title}`));
  const reg = s.registered.filter((r) => match(`${r.full_name} ${r.email} ${r.country}`));
  const waiting = notYetEnrolled(s);
  const isCyber = s.key.startsWith("Cybersecurity");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-2"><ArrowLeft size={15} /> All programmes</Button>
        {isCyber && (
          <div className="ml-auto flex gap-2">
            <Link to="/admin/cybersecurity-course"><Button size="sm" variant="outline" className="gap-1.5"><ShieldCheck size={14} /> Bootcamp days</Button></Link>
          </div>
        )}
      </div>
      <div>
        <h2 className="text-xl font-serif font-bold text-foreground">{s.label}</h2>
        <p className="text-sm text-muted-foreground">{s.courses.length} course{s.courses.length === 1 ? "" : "s"} · {s.registered.length} registered · {s.enrolledActive} enrolled{s.pending ? ` · ${s.pending} pending` : ""}</p>
      </div>
      <Tabs defaultValue="courses">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="courses" className="gap-1.5"><BookOpen size={14} /> Courses ({s.courses.length})</TabsTrigger>
          <TabsTrigger value="registered" className="gap-1.5"><ClipboardList size={14} /> Registered ({s.registered.length})</TabsTrigger>
          <TabsTrigger value="enrolled" className="gap-1.5"><UserCheck size={14} /> Enrolled ({s.enrolments.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="courses" className="space-y-3 mt-4">
          {s.courses.length === 0 && <Card><CardContent className="p-6 text-sm text-muted-foreground">No courses in this programme yet. Add one from the Courses page and choose this category.</CardContent></Card>}
          {s.courses.map((c) => <CourseLine key={c.id} course={c} enrolled={perCourse(c.id)} />)}
        </TabsContent>

        <TabsContent value="registered" className="space-y-2 mt-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[12rem]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="pl-9" /></div>
            <Button variant="outline" className="gap-1.5" disabled={!s.registered.length} onClick={() => download(`${s.label}-registered.csv`, s.registered.map((r) => ({ name: r.full_name, email: r.email, country: r.country, registered: fmtDate(r.created_at) })))}><Download size={14} /> Export</Button>
          </div>
          <p className="text-xs text-muted-foreground">{waiting.length} of {s.registered.length} have not enrolled yet. They are tagged below for follow-up.</p>
          {reg.length === 0 && <Card><CardContent className="p-6 text-sm text-muted-foreground">No registrations found.</CardContent></Card>}
          {reg.map((r: InterestRow) => (
            <Person key={r.id} name={r.full_name} email={r.email} meta={`${r.country ?? ""} ${r.country ? "·" : ""} ${fmtDate(r.created_at)}`}
              tag={waiting.includes(r) ? <Badge variant="secondary" className="text-[10px]">Not enrolled</Badge> : <Badge className="bg-green-500/10 text-green-600 border-0 text-[10px]">Enrolled</Badge>} />
          ))}
        </TabsContent>

        <TabsContent value="enrolled" className="space-y-2 mt-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[12rem]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people or courses" className="pl-9" /></div>
            <Button variant="outline" className="gap-1.5" disabled={!s.enrolments.length} onClick={() => download(`${s.label}-enrolled.csv`, s.enrolments.map((e) => ({ name: e.full_name, email: e.email, course: e.courses?.title, status: e.status ?? "active", progress: e.progress ?? 0, enrolled: fmtDate(e.enrolled_at) })))}><Download size={14} /> Export</Button>
          </div>
          {people.length === 0 && <Card><CardContent className="p-6 text-sm text-muted-foreground">No enrolments found.</CardContent></Card>}
          {people.map((e, i) => (
            <Person key={e.id ?? i} name={e.full_name ?? ""} email={e.email ?? ""} meta={`${e.courses?.title ?? ""} · ${fmtDate(e.enrolled_at)} · ${e.progress ?? 0}%`}
              tag={<Badge variant={(e.status ?? "active") === "active" ? "default" : "secondary"} className="text-[10px] capitalize">{e.status ?? "active"}</Badge>} />
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
};

const AdminProgrammes = () => {
  const [params, setParams] = useSearchParams();
  const selected = params.get("p");
  const courses = useQuery({ queryKey: ["admin-courses"], queryFn: () => api.get<CourseRow[]>("/api/admin/courses") });
  const enrolments = useQuery({ queryKey: ["admin-enrollments"], queryFn: () => api.get<EnrolmentRow[]>("/api/admin/enrollments") });
  const interests = useQuery({ queryKey: ["admin-cybersecurity-interests"], queryFn: () => api.get<InterestRow[]>("/api/admin/cybersecurity-interests") });
  const loading = courses.isLoading || enrolments.isLoading || interests.isLoading;
  const folders = useMemo(() => FOLDERS.map((f) => ({ key: f.key, label: f.label, aliases: f.aliases })), []);
  const summaries = useMemo(() => summariseProgrammes(folders, courses.data ?? [], enrolments.data ?? [], interests.data ?? []), [folders, courses.data, enrolments.data, interests.data]);
  const current = summaries.find((s) => s.key === selected);

  return (
    <AdminLayout>
      <div className="space-y-6">
        <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
          <h1 className="text-2xl font-serif font-bold text-foreground">Programmes</h1>
          <p className="text-sm text-muted-foreground">One place for every programme: its courses and prices, who registered and who enrolled.</p>
        </motion.div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
        ) : current ? (
          <Detail s={current} onBack={() => setParams({})} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {summaries.map((s) => (
              <button key={s.key} type="button" onClick={() => setParams({ p: s.key })} className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
                <Card className="border-border bg-card h-full transition-colors hover:border-primary/40">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold text-foreground leading-snug">{s.label}</h2>
                      {s.needsPrice > 0 && <Badge className="bg-amber-500/10 text-amber-600 border-0 text-[10px] shrink-0">{s.needsPrice} need price</Badge>}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-muted/40 py-2"><BookOpen size={14} className="mx-auto text-muted-foreground" /><p className="text-lg font-bold text-foreground">{s.courses.length}</p><p className="text-[10px] text-muted-foreground">Courses</p></div>
                      <div className="rounded-lg bg-muted/40 py-2"><Users size={14} className="mx-auto text-muted-foreground" /><p className="text-lg font-bold text-foreground">{s.registered.length}</p><p className="text-[10px] text-muted-foreground">Registered</p></div>
                      <div className="rounded-lg bg-muted/40 py-2"><UserCheck size={14} className="mx-auto text-muted-foreground" /><p className="text-lg font-bold text-foreground">{s.enrolledActive}</p><p className="text-[10px] text-muted-foreground">Enrolled</p></div>
                    </div>
                    <p className="text-xs text-muted-foreground">{s.publishedCourses} of {s.courses.length} published{s.pending ? ` · ${s.pending} pending` : ""}</p>
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>
        )}
        {(courses.isError || enrolments.isError || interests.isError) && <p className="text-sm text-destructive">Some data could not be loaded. Refresh to try again.</p>}
      </div>
    </AdminLayout>
  );
};

export default AdminProgrammes;
