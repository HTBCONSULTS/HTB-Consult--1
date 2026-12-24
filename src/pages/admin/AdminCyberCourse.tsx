import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, Loader2, Lock, Mail, ShieldCheck, Trash2, Unlock, Upload, UserPlus, Video } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { fadeUp } from "@/lib/animations";
import { api } from "@/lib/api";

type CyberMaterial = { id: string; day: number; audience: "learner" | "instructor"; kind: string; title: string; filename: string; size_bytes: number };
type Day = { day: number; weekday: string; title: string; course_id: string | null };
type Learner = { id: string; full_name: string | null; email: string; unlocked_days: number[] };
type Overview = { days: Day[]; zoom_url: string; materials: CyberMaterial[]; learners: Learner[] };

const formatSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const fileLabel = (name: string) => name.split(".").pop()?.toUpperCase() ?? "";
const PATHWAY = "/courses?category=Cybersecurity%20%26%20Information%20Security";

const KEY = ["admin-cyber-course"];

const AdminCyberCourse = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [zoom, setZoom] = useState("");
  const { data, isLoading, isError } = useQuery({ queryKey: KEY, queryFn: () => api.get<Overview>("/api/cyber-course/admin/overview") });
  useEffect(() => { if (data) setZoom(data.zoom_url); }, [data?.zoom_url]);

  const onError = (e: Error) => toast({ title: "Something went wrong", description: e.message, variant: "destructive" });
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });

  const access = useMutation({
    mutationFn: (b: { user_id?: string; day: number; unlocked: boolean }) => api.put("/api/cyber-course/admin/unlocks", b),
    onSuccess: refresh, onError,
  });
  const addLearner = useMutation({
    mutationFn: (e: string) => api.post<{ created: boolean; emailed: boolean }>("/api/cyber-course/admin/learners", { email: e }),
    onSuccess: (r) => {
      setEmail(""); refresh();
      toast(r.created
        ? r.emailed
          ? { title: "Account created and login emailed", description: "All days start locked." }
          : { title: "Account created, but the email was not sent", description: "Ask them to use “Forgot password” on the sign-in page.", variant: "destructive" }
        : { title: "Learner added", description: "All days start locked." });
    }, onError,
  });
  const saveZoom = useMutation({
    mutationFn: (url: string) => api.put("/api/cyber-course/admin/zoom", { url }),
    onSuccess: () => { refresh(); toast({ title: "Zoom link saved", description: "Learners see it on every day they have unlocked." }); }, onError,
  });
  const resendLogin = useMutation({
    mutationFn: (id: string) => api.post(`/api/cyber-course/admin/learners/${id}/resend-login`, {}),
    onSuccess: () => toast({ title: "Login emailed", description: "They have a new password." }), onError,
  });
  const removeLearner = useMutation({ mutationFn: (id: string) => api.delete(`/api/cyber-course/admin/learners/${id}`), onSuccess: refresh, onError });
  const updateMaterial = useMutation({
    mutationFn: ({ id, ...b }: { id: string; audience?: string; day?: number }) => api.patch(`/api/cyber-course/admin/materials/${id}`, b),
    onSuccess: refresh, onError,
  });
  const deleteMaterial = useMutation({ mutationFn: (id: string) => api.delete(`/api/cyber-course/admin/materials/${id}`), onSuccess: refresh, onError });
  const uploadFiles = useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      files.forEach(f => form.append("files", f));
      return api.upload<{ saved: CyberMaterial[] }>("/api/cyber-course/admin/materials", form);
    },
    onSuccess: r => { refresh(); toast({ title: `${r.saved.length} file${r.saved.length === 1 ? "" : "s"} uploaded`, description: "Sorted into days by file name. Check the list below." }); },
    onError,
  });

  const days = data?.days ?? [];
  const learners = data?.learners ?? [];
  const sections = [...days.map(d => ({ day: d.day, label: `Day ${d.day} · ${d.weekday}: ${d.title}`, courseId: d.course_id })), { day: 0, label: "Course-wide instructor pack", courseId: null }];
  const submitLearner = (e: FormEvent) => { e.preventDefault(); if (email.trim()) addLearner.mutate(email.trim()); };
  const confirmBulk = (day: number, unlocked: boolean) => {
    if (window.confirm(`${unlocked ? "Unlock" : "Lock"} Day ${day} for all ${learners.length} learners?`)) access.mutate({ day, unlocked });
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2"><ShieldCheck size={22} className="text-primary" /><h1 className="text-2xl font-serif font-bold text-foreground">Cybersecurity Bootcamp</h1></div>
            <p className="text-sm text-muted-foreground mt-1">Each day is a locked course under Courses → Cybersecurity Bootcamp. Add learners, then unlock each day for the people who should see it.</p>
          </div>
          <Button asChild variant="outline" size="sm" className="gap-2"><Link to={PATHWAY}><Eye size={14} /> View on Courses</Link></Button>
        </motion.div>

        {isLoading ? <Skeleton className="h-64 w-full rounded-lg" /> : isError ? <Card><CardContent className="p-8 text-center text-destructive">Could not load the course.</CardContent></Card> : (
          <>
            {/* ── Zoom ───────────────────────────────────────────── */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Zoom link</h2>
              <form onSubmit={e => { e.preventDefault(); saveZoom.mutate(zoom.trim()); }} className="flex flex-col sm:flex-row gap-2 max-w-2xl">
                <Input type="url" value={zoom} onChange={e => setZoom(e.target.value)} placeholder="https://zoom.us/j/..." className="bg-card border-border text-foreground placeholder:text-muted-foreground" aria-label="Zoom link" />
                <Button type="submit" disabled={saveZoom.isPending} className="gap-2 shrink-0">{saveZoom.isPending ? <Loader2 size={14} className="animate-spin" /> : <Video size={14} />} Save link</Button>
              </form>
              <p className="text-xs text-muted-foreground">Shown as "Join Live Class" on each day's course page, only to learners who have that day unlocked. Leave it blank and save to remove it.</p>
            </section>

            {/* ── Access ─────────────────────────────────────────── */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-foreground">Learners and access</h2>
              <form onSubmit={submitLearner} className="flex flex-col sm:flex-row gap-2 max-w-xl">
                <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Learner's account email" className="bg-card border-border text-foreground placeholder:text-muted-foreground" aria-label="Learner's account email" />
                <Button type="submit" disabled={addLearner.isPending} className="gap-2 shrink-0">{addLearner.isPending ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} Add learner</Button>
              </form>
              <p className="text-xs text-muted-foreground">If they have no Academy account yet, one is created and their login details are emailed to them. Unlocked days appear for them under Courses → Cybersecurity Bootcamp and in My Learning.</p>

              <Card className="border-border bg-card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left">
                      <th className="p-3 font-semibold text-foreground">Learner</th>
                      {days.map(d => (
                        <th key={d.day} className="p-3 text-center font-semibold text-foreground whitespace-nowrap">
                          <div title={d.title}>Day {d.day}<span className="block text-[10px] font-normal text-muted-foreground">{d.weekday.slice(0, 3)}</span></div>
                          {learners.length > 0 && (
                            <div className="flex justify-center gap-1 mt-1">
                              <button type="button" onClick={() => confirmBulk(d.day, true)} className="text-[10px] text-primary hover:underline">all</button>
                              <span className="text-[10px] text-muted-foreground">/</span>
                              <button type="button" onClick={() => confirmBulk(d.day, false)} className="text-[10px] text-muted-foreground hover:underline">none</button>
                            </div>
                          )}
                        </th>
                      ))}
                      <th className="p-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {learners.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No learners yet. Add someone by email above.</td></tr>}
                    {learners.map(l => (
                      <tr key={l.id} className="border-b border-border last:border-0">
                        <td className="p-3"><p className="font-medium text-foreground">{l.full_name || "No name"}</p><p className="text-xs text-muted-foreground">{l.email}</p></td>
                        {days.map(d => {
                          const open = l.unlocked_days.includes(d.day);
                          return (
                            <td key={d.day} className="p-3 text-center">
                              <button
                                type="button" disabled={access.isPending}
                                onClick={() => access.mutate({ user_id: l.id, day: d.day, unlocked: !open })}
                                aria-pressed={open} aria-label={`${open ? "Lock" : "Unlock"} day ${d.day} for ${l.full_name || l.email}`}
                                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${open ? "bg-primary/15 border-primary/40 text-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
                              >
                                {open ? <Unlock size={15} /> : <Lock size={15} />}
                              </button>
                            </td>
                          );
                        })}
                        <td className="p-3 text-right whitespace-nowrap">
                          <Button variant="ghost" size="sm" disabled={resendLogin.isPending} title="Email a new password"
                            onClick={() => { if (window.confirm(`Email ${l.full_name || l.email} a new password? Their current password stops working.`)) resendLogin.mutate(l.id); }}
                            aria-label={`Resend login to ${l.full_name || l.email}`}><Mail size={14} /></Button>
                          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => { if (window.confirm(`Remove ${l.full_name || l.email} from the course? Their unlocks are removed too.`)) removeLearner.mutate(l.id); }}
                            aria-label={`Remove ${l.full_name || l.email}`}><Trash2 size={14} /></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </section>

            {/* ── Materials ─────────────────────────────────────── */}
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Materials</h2>
                  <p className="text-xs text-muted-foreground">Upload many files at once: names like "Day_2_Lecture_Notes.pdf" are sorted automatically. Instructor files are never shown to learners.</p>
                </div>
                <input ref={fileInput} type="file" multiple accept=".pdf,.docx,.pptx,.xlsx" className="hidden"
                  onChange={e => { if (e.target.files?.length) uploadFiles.mutate(Array.from(e.target.files)); e.target.value = ""; /* copy first: clearing the input empties its live FileList */ }} />
                <Button onClick={() => fileInput.current?.click()} disabled={uploadFiles.isPending} className="gap-2 shrink-0">
                  {uploadFiles.isPending ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Upload files
                </Button>
              </div>

              {sections.map(s => {
                const items = (data?.materials ?? []).filter(m => m.day === s.day);
                if (s.day === 0 && items.length === 0) return null;
                return (
                  <Card key={s.day} className="border-border bg-card">
                    <CardContent className="p-4 md:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-foreground">{s.label}</h3>
                        {s.courseId && <Link to={`/course/${s.courseId}`} className="text-xs text-primary hover:underline">Open course page →</Link>}
                      </div>
                      {items.length === 0 ? <p className="text-sm text-muted-foreground mt-2">No files yet.</p> : (
                        <ul className="mt-3 divide-y divide-border">
                          {items.map(m => (
                            <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-foreground">{m.kind}</p>
                                <p className="text-xs text-muted-foreground truncate">{m.filename} · {fileLabel(m.filename)} · {formatSize(m.size_bytes)}</p>
                              </div>
                              <button type="button" disabled={updateMaterial.isPending}
                                onClick={() => updateMaterial.mutate({ id: m.id, audience: m.audience === "learner" ? "instructor" : "learner" })}
                                title="Click to switch who can see this file"
                                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${m.audience === "learner" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500" : "border-amber-500/30 bg-amber-500/10 text-amber-500"}`}>
                                {m.audience === "learner" ? "Learners" : "Instructors only"}
                              </button>
                              <Button variant="ghost" size="sm" onClick={() => api.download(`/api/cyber-course/materials/${m.id}/download`, m.filename).catch(onError)} aria-label={`Download ${m.filename}`}><Download size={14} /></Button>
                              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => { if (window.confirm(`Delete ${m.filename}? Learners will lose access to it.`)) deleteMaterial.mutate(m.id); }}
                                aria-label={`Delete ${m.filename}`}><Trash2 size={14} /></Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminCyberCourse;
