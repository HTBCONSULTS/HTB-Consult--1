import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { Cohort } from "@/hooks/use-cohorts";

interface Template { key: string; name: string; subject: string; body: string; variables: string; active: boolean }
interface Entry { id: string; email: string; full_name: string | null; template_key: string | null; kind: string; subject: string; status: string; error: string | null; created_at: string }

function TemplatesTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["comm-templates"], queryFn: () => api.get<Template[]>("/api/admin/communications/templates") });
  const [key, setKey] = useState<string>("");
  const [draft, setDraft] = useState<Template | null>(null);
  const [preview, setPreview] = useState<{ subject: string; body: string } | null>(null);
  useEffect(() => { if (!key && list.data?.[0]) setKey(list.data[0].key); }, [list.data, key]);
  useEffect(() => { const t = list.data?.find((x) => x.key === key); if (t) { setDraft({ ...t }); setPreview(null); } }, [key, list.data]);
  const save = useMutation({
    mutationFn: () => api.put(`/api/admin/communications/templates/${key}`, { subject: draft!.subject, body: draft!.body, active: draft!.active }),
    onSuccess: () => { toast({ title: "Template saved" }); qc.invalidateQueries({ queryKey: ["comm-templates"] }); },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  const show = useMutation({ mutationFn: () => api.post<{ subject: string; body: string }>("/api/admin/communications/preview", { subject: draft!.subject, body: draft!.body }), onSuccess: setPreview });
  if (list.isLoading || !draft) return <Skeleton className="h-48 w-full" />;
  return (
    <div className="grid md:grid-cols-[220px_1fr] gap-4">
      <ul className="space-y-1">{list.data!.map((t) => (
        <li key={t.key}><button onClick={() => setKey(t.key)} className={`w-full text-left rounded px-3 py-2 text-sm ${key === t.key ? "bg-primary/10 font-medium" : "hover:bg-muted"}`}>{t.name}{!t.active && <span className="ml-2 text-xs text-muted-foreground">off</span>}</button></li>
      ))}</ul>
      <div className="space-y-3">
        <div className="flex items-center gap-2"><Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} /><Label>Send this email automatically</Label></div>
        <div className="space-y-1"><Label>Subject</Label><Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></div>
        <div className="space-y-1"><Label>Message</Label><Textarea rows={10} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></div>
        <p className="text-xs text-muted-foreground">Available fields: {draft.variables.split(",").filter(Boolean).map((v) => `{{${v}}}`).join(" ")}</p>
        <div className="flex gap-2"><Button disabled={save.isPending} onClick={() => save.mutate()}>Save</Button><Button variant="outline" onClick={() => show.mutate()}>Preview</Button></div>
        {preview && <Card><CardContent className="p-4 text-sm space-y-2"><p className="font-semibold">{preview.subject}</p><p className="whitespace-pre-wrap">{preview.body}</p></CardContent></Card>}
      </div>
    </div>
  );
}

function SendTab() {
  const { toast } = useToast();
  const [type, setType] = useState<"user" | "cohort" | "course">("cohort");
  const [email, setEmail] = useState("");
  const [id, setId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const cohorts = useQuery({ queryKey: ["admin-cohorts"], queryFn: () => api.get<Cohort[]>("/api/admin/cohorts") });
  const courses = useQuery({ queryKey: ["admin-cohort-courses"], queryFn: () => api.get<{ id: string; title: string }[]>("/api/admin/courses") });
  const send = useMutation({
    mutationFn: () => api.post<{ queued: number }>("/api/admin/communications/send", { audience: { type, email, id }, subject, body }),
    onSuccess: (r) => { toast({ title: `Queued for ${r.queued} learner${r.queued === 1 ? "" : "s"}` }); setSubject(""); setBody(""); },
    onError: (e: Error) => toast({ title: "Could not send", description: e.message, variant: "destructive" }),
  });
  const ready = subject.trim() && body.trim() && (type === "user" ? email.trim() : id);
  return (
    <div className="max-w-2xl space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1"><Label>Send to</Label>
          <Select value={type} onValueChange={(v) => { setType(v as typeof type); setId(""); }}><SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="user">One learner</SelectItem><SelectItem value="cohort">A cohort</SelectItem><SelectItem value="course">Everyone on a course</SelectItem></SelectContent></Select></div>
        {type === "user" ? <div className="space-y-1"><Label>Learner email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div> : (
          <div className="space-y-1"><Label>{type === "cohort" ? "Cohort" : "Course"}</Label>
            <Select value={id} onValueChange={setId}><SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{(type === "cohort" ? (cohorts.data ?? []).map((c) => ({ id: c.id, label: `${c.name} · ${c.course_title}` })) : (courses.data ?? []).map((c) => ({ id: c.id, label: c.title }))).map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}</SelectContent></Select></div>
        )}
      </div>
      <div className="space-y-1"><Label>Subject</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
      <div className="space-y-1"><Label>Message</Label><Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Use {{name}} to greet each learner by first name." /></div>
      <Button disabled={!ready || send.isPending} onClick={() => { if (confirm("Send this message now?")) send.mutate(); }}>Send message</Button>
    </div>
  );
}

function HistoryTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["comm-history"], queryFn: () => api.get<Entry[]>("/api/admin/communications/history"), refetchInterval: 30_000 });
  const retry = useMutation({ mutationFn: () => api.post("/api/admin/communications/retry", {}), onSuccess: () => { toast({ title: "Retried failed emails" }); qc.invalidateQueries({ queryKey: ["comm-history"] }); } });
  const tone = (s: string) => (s === "sent" ? "default" : s === "failed" ? "destructive" : "secondary");
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center"><p className="text-sm text-muted-foreground">The latest 200 emails. "Not configured" means no SMTP mailbox is set up on the server.</p><Button size="sm" variant="outline" onClick={() => retry.mutate()}>Retry failed</Button></div>
      {isLoading ? <Skeleton className="h-32 w-full" /> : (data ?? []).map((e) => (
        <Card key={e.id}><CardContent className="p-3 flex flex-wrap justify-between gap-2 text-sm">
          <span className="min-w-0"><span className="font-medium">{e.subject}</span><span className="block text-xs text-muted-foreground">{e.full_name ?? e.email} · {e.kind === "manual" ? "manual" : e.template_key} · {new Date(e.created_at).toLocaleString("en-GB")}{e.error ? ` · ${e.error}` : ""}</span></span>
          <Badge variant={tone(e.status) as "default"}>{e.status.replace("_", " ")}</Badge>
        </CardContent></Card>
      ))}
    </div>
  );
}

export default function AdminCommunications() {
  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-1">Communications</h1>
      <p className="text-sm text-muted-foreground mb-5">Edit the automatic emails, message learners and cohorts, and see what was sent.</p>
      <Tabs defaultValue="templates">
        <TabsList><TabsTrigger value="templates">Templates</TabsTrigger><TabsTrigger value="send">Send a message</TabsTrigger><TabsTrigger value="history">History</TabsTrigger></TabsList>
        <TabsContent value="templates" className="pt-4"><TemplatesTab /></TabsContent>
        <TabsContent value="send" className="pt-4"><SendTab /></TabsContent>
        <TabsContent value="history" className="pt-4"><HistoryTab /></TabsContent>
      </Tabs>
    </AdminLayout>
  );
}
