import { useState } from "react";
import { Plus, Pencil, Trash2, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import AdminLayout from "@/components/AdminLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Cohort, formatDate, spacesText, STATUS_LABEL } from "@/hooks/use-cohorts";

interface CourseOption { id: string; title: string }
interface Tutor { id: string; full_name: string; email: string }
interface Learner { enrollment_id: string; enrol_type: string; sponsor_name: string; full_name: string; email: string; status: string; enrolled_at?: string }

const EMPTY = {
  course_id: "", name: "", start_date: "", end_date: "", registration_opens: "", registration_closes: "",
  session_days: "", session_time: "", timezone: "Africa/Lagos", tutor_id: "", tutor_name: "",
  capacity: "0", delivery_method: "online", meeting_url: "", venue: "", status: "upcoming", is_published: false,
};
type Form = typeof EMPTY;

const STORED_STATUSES = ["upcoming", "open", "in_progress", "completed", "cancelled"] as const;
const d = (v: string | null | undefined) => (v ? v.slice(0, 10) : "");

export default function AdminCohorts() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Cohort | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [viewing, setViewing] = useState<Cohort | null>(null);

  const cohorts = useQuery({ queryKey: ["admin-cohorts"], queryFn: () => api.get<Cohort[]>("/api/admin/cohorts") });
  const courses = useQuery({ queryKey: ["admin-cohort-courses"], queryFn: () => api.get<CourseOption[]>("/api/admin/courses") });
  const tutors = useQuery({ queryKey: ["admin-cohort-tutors"], queryFn: () => api.get<Tutor[]>("/api/admin/cohorts/tutors") });
  const learners = useQuery({
    queryKey: ["admin-cohort-learners", viewing?.id],
    enabled: !!viewing,
    queryFn: () => api.get<Learner[]>(`/api/admin/cohorts/${viewing!.id}/learners`),
  });

  const [enrol, setEnrol] = useState({ email: "", enrol_type: "manual", sponsor_name: "", force: false });
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const refreshLearners = () => {
    qc.invalidateQueries({ queryKey: ["admin-cohort-learners"] });
    qc.invalidateQueries({ queryKey: ["admin-cohorts"] });
    qc.invalidateQueries({ queryKey: ["cohorts"] });
  };
  const enrolMut = useMutation({
    mutationFn: () => api.post("/api/admin/enrolments", { ...enrol, course_id: viewing!.course_id, cohort_id: viewing!.id }),
    onSuccess: () => { toast({ title: "Learner enrolled" }); setEnrol({ email: "", enrol_type: "manual", sponsor_name: "", force: false }); refreshLearners(); },
    onError: (e: Error) => toast({ title: "Could not enrol", description: e.message, variant: "destructive" }),
  });
  const statusMut = useMutation({
    mutationFn: (v: { id: string; action: string }) => api.post<{ promoted: number }>(`/api/admin/enrolments/${v.id}/status`, { action: v.action }),
    onSuccess: (r) => { toast({ title: "Enrolment updated", description: r.promoted ? `${r.promoted} learner(s) moved up from the waiting list.` : undefined }); refreshLearners(); },
    onError: (e: Error) => toast({ title: "Could not update", description: e.message, variant: "destructive" }),
  });
  const transferMut = useMutation({
    mutationFn: (v: { id: string; cohort_id: string }) => api.post(`/api/admin/enrolments/${v.id}/transfer`, { cohort_id: v.cohort_id }),
    onSuccess: () => { toast({ title: "Learner moved" }); refreshLearners(); },
    onError: (e: Error) => toast({ title: "Could not move learner", description: e.message, variant: "destructive" }),
  });
  const siblings = (cohorts.data ?? []).filter((c) => viewing && c.course_id === viewing.course_id && c.id !== viewing.id && c.status !== "cancelled" && c.status !== "completed");

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const startCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const startEdit = (c: Cohort) => {
    setEditing(c);
    setForm({
      course_id: c.course_id, name: c.name, start_date: d(c.start_date), end_date: d(c.end_date),
      registration_opens: d(c.registration_opens), registration_closes: d(c.registration_closes),
      session_days: c.session_days, session_time: c.session_time, timezone: c.timezone,
      tutor_id: c.tutor_id ?? "", tutor_name: c.tutor_name, capacity: String(c.capacity),
      delivery_method: c.delivery_method, meeting_url: c.meeting_url ?? "", venue: c.venue,
      status: c.status, is_published: c.is_published,
    });
    setOpen(true);
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, capacity: Number(form.capacity), tutor_id: form.tutor_id || null };
      return editing ? api.patch(`/api/admin/cohorts/${editing.id}`, body) : api.post("/api/admin/cohorts", body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-cohorts"] });
      qc.invalidateQueries({ queryKey: ["cohorts"] });
      toast({ title: editing ? "Cohort updated" : "Cohort created" });
      setOpen(false);
    },
    onError: (e: Error) => toast({ title: "Could not save cohort", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/cohorts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-cohorts"] });
      qc.invalidateQueries({ queryKey: ["cohorts"] });
      toast({ title: "Cohort deleted" });
    },
    onError: (e: Error) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });

  const field = (label: string, node: React.ReactNode) => (
    <div className="space-y-1.5"><Label>{label}</Label>{node}</div>
  );

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Cohorts</h1>
          <p className="text-sm text-muted-foreground">Scheduled intakes of a course. Published cohorts appear on the training calendar.</p>
        </div>
        <Button onClick={startCreate}><Plus className="w-4 h-4 mr-1" /> New cohort</Button>
      </div>

      {cohorts.isLoading ? <Skeleton className="h-40 w-full" /> : (cohorts.data ?? []).length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">No cohorts yet. Create the first one.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {cohorts.data!.map((c) => (
            <Card key={c.id}><CardContent className="p-4 flex flex-wrap items-center gap-3 justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{c.name}</span>
                  <Badge variant="outline">{c.reference}</Badge>
                  <Badge>{STATUS_LABEL[c.effective_status]}</Badge>
                  {!c.is_published && <Badge variant="secondary">Draft</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  {c.course_title} · {formatDate(c.start_date)} to {formatDate(c.end_date)} · {spacesText(c)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setViewing(c)}><Users className="w-4 h-4 mr-1" />{c.seats_taken}</Button>
                <Button size="sm" variant="outline" onClick={() => startEdit(c)}><Pencil className="w-4 h-4" /></Button>
                <Button size="sm" variant="outline" onClick={() => { if (confirm(`Delete ${c.name}?`)) remove.mutate(c.id); }}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit cohort" : "New cohort"}</DialogTitle></DialogHeader>
          <div className="grid sm:grid-cols-2 gap-4">
            {field("Course", (
              <Select value={form.course_id} onValueChange={(v) => set("course_id", v)}>
                <SelectTrigger><SelectValue placeholder="Choose a course" /></SelectTrigger>
                <SelectContent>{(courses.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}</SelectContent>
              </Select>
            ))}
            {field("Cohort name", <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. March 2027 intake" />)}
            {field("Start date", <Input type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />)}
            {field("End date", <Input type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />)}
            {field("Registration opens", <Input type="date" value={form.registration_opens} onChange={(e) => set("registration_opens", e.target.value)} />)}
            {field("Registration closes", <Input type="date" value={form.registration_closes} onChange={(e) => set("registration_closes", e.target.value)} />)}
            {field("Training days", <Input value={form.session_days} onChange={(e) => set("session_days", e.target.value)} placeholder="Tue and Thu" />)}
            {field("Session time", <Input value={form.session_time} onChange={(e) => set("session_time", e.target.value)} placeholder="18:00 to 20:00" />)}
            {field("Timezone", <Input value={form.timezone} onChange={(e) => set("timezone", e.target.value)} />)}
            {field("Maximum learners (0 = no limit)", <Input type="number" min={0} value={form.capacity} onChange={(e) => set("capacity", e.target.value)} />)}
            {field("Tutor", (
              <Select value={form.tutor_id || "none"} onValueChange={(v) => set("tutor_id", v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not assigned</SelectItem>
                  {(tutors.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{t.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            ))}
            {field("Tutor name shown publicly", <Input value={form.tutor_name} onChange={(e) => set("tutor_name", e.target.value)} />)}
            {field("Delivery method", (
              <Select value={form.delivery_method} onValueChange={(v) => set("delivery_method", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="in_person">In person</SelectItem>
                  <SelectItem value="hybrid">Hybrid</SelectItem>
                </SelectContent>
              </Select>
            ))}
            {field("Status", (
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STORED_STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>)}</SelectContent>
              </Select>
            ))}
            {field("Meeting link (shown only to enrolled learners)", <Input value={form.meeting_url} onChange={(e) => set("meeting_url", e.target.value)} />)}
            {field("Venue", <Input value={form.venue} onChange={(e) => set("venue", e.target.value)} />)}
            <div className="flex items-center gap-2 sm:col-span-2">
              <Switch checked={form.is_published} onCheckedChange={(v) => set("is_published", v)} />
              <Label>Published on the training calendar</Label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={save.isPending || !form.course_id || !form.name} onClick={() => save.mutate()}>
              {save.isPending ? "Saving..." : "Save cohort"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Learners in {viewing?.name}</DialogTitle></DialogHeader>
          <div className="rounded-md border p-3 space-y-2">
            <p className="text-sm font-medium">Enrol a learner</p>
            <div className="grid sm:grid-cols-2 gap-2">
              <Input placeholder="Learner email" value={enrol.email} onChange={(e) => setEnrol({ ...enrol, email: e.target.value })} />
              <Select value={enrol.enrol_type} onValueChange={(v) => setEnrol({ ...enrol, enrol_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="complimentary">Complimentary</SelectItem>
                  <SelectItem value="sponsored">Sponsored</SelectItem>
                </SelectContent>
              </Select>
              {enrol.enrol_type === "sponsored" && <Input placeholder="Sponsor name" value={enrol.sponsor_name} onChange={(e) => setEnrol({ ...enrol, sponsor_name: e.target.value })} />}
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={enrol.force} onCheckedChange={(v) => setEnrol({ ...enrol, force: v })} /> Allow over capacity
              </label>
              <Button size="sm" disabled={!enrol.email || enrolMut.isPending} onClick={() => enrolMut.mutate()}>Enrol</Button>
            </div>
          </div>
          {learners.isLoading ? <Skeleton className="h-24 w-full" /> : (learners.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No learners in this cohort yet.</p>
          ) : (
            <ul className="divide-y">
              {learners.data!.map((l, i) => (
                <li key={l.enrollment_id} className="py-2 space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <span>{l.full_name}<span className="block text-xs text-muted-foreground">{l.email}{l.enrol_type !== "standard" ? ` · ${l.enrol_type}${l.sponsor_name ? ` (${l.sponsor_name})` : ""}` : ""}</span></span>
                    <Badge variant="outline">{l.status === "waitlisted" ? `waiting list #${(learners.data!.filter((x, j) => j <= i && x.status === "waitlisted").length)}` : l.status}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {["active", "pending"].includes(l.status) && <Button size="sm" variant="outline" onClick={() => statusMut.mutate({ id: l.enrollment_id, action: "defer" })}>Defer</Button>}
                    {["active", "pending", "waitlisted", "deferred"].includes(l.status) && <Button size="sm" variant="outline" onClick={() => { if (confirm(`Cancel ${l.full_name}'s enrolment?`)) statusMut.mutate({ id: l.enrollment_id, action: "cancel" }); }}>Cancel</Button>}
                    {["active", "pending"].includes(l.status) && <Button size="sm" variant="outline" onClick={() => statusMut.mutate({ id: l.enrollment_id, action: "withdraw" })}>Withdrawn</Button>}
                    {["cancelled", "deferred"].includes(l.status) && <Button size="sm" variant="outline" onClick={() => statusMut.mutate({ id: l.enrollment_id, action: "reactivate" })}>Reactivate</Button>}
                    {["active", "pending", "deferred"].includes(l.status) && siblings.length > 0 && (
                      <span className="flex gap-1.5">
                        <Select value={moveTo[l.enrollment_id] ?? ""} onValueChange={(v) => setMoveTo({ ...moveTo, [l.enrollment_id]: v })}>
                          <SelectTrigger className="h-8 w-44"><SelectValue placeholder="Move to…" /></SelectTrigger>
                          <SelectContent>{siblings.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button size="sm" variant="outline" disabled={!moveTo[l.enrollment_id]} onClick={() => transferMut.mutate({ id: l.enrollment_id, cohort_id: moveTo[l.enrollment_id] })}>Move</Button>
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
