import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2 } from "lucide-react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";

type Row = Record<string, any> & { id: string };
interface FieldDef { name: string; label: string; type?: "text" | "long" | "bool" | "int" | "date" }
interface CollectionDef { key: string; label: string; titleField: string; fields: FieldDef[] }

const COLLECTIONS: CollectionDef[] = [
  { key: "banners", label: "Banners", titleField: "title", fields: [
    { name: "title", label: "Headline" }, { name: "body", label: "Text" }, { name: "cta_label", label: "Button label" }, { name: "cta_link", label: "Button link (/page or https://)" },
    { name: "starts_on", label: "Show from", type: "date" }, { name: "ends_on", label: "Show until", type: "date" }, { name: "published", label: "Published", type: "bool" } ] },
  { key: "announcements", label: "Announcements", titleField: "title", fields: [
    { name: "title", label: "Title" }, { name: "body", label: "Text", type: "long" }, { name: "link", label: "Link (/page or https://)" }, { name: "published", label: "Published", type: "bool" } ] },
  { key: "faqs", label: "FAQs", titleField: "question", fields: [
    { name: "question", label: "Question" }, { name: "answer", label: "Answer", type: "long" }, { name: "sort_order", label: "Order (lowest first)", type: "int" }, { name: "published", label: "Published", type: "bool" } ] },
  { key: "testimonials", label: "Testimonials", titleField: "author", fields: [
    { name: "quote", label: "Quote", type: "long" }, { name: "author", label: "Name" }, { name: "role", label: "Role or organisation" },
    { name: "verified", label: "Verified with the person (only verified testimonials are shown)", type: "bool" }, { name: "sort_order", label: "Order", type: "int" }, { name: "published", label: "Published", type: "bool" } ] },
];

function CollectionTab({ def }: { def: CollectionDef }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [form, setForm] = useState<Record<string, any>>({});
  const list = useQuery({ queryKey: ["admin-content", def.key], queryFn: () => api.get<Row[]>(`/api/admin/content/${def.key}`) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-content", def.key] }); qc.invalidateQueries({ queryKey: ["content"] }); };
  const open = (r: Row | "new") => { setEditing(r); setForm(r === "new" ? { published: false } : { ...r }); };
  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {};
      for (const f of def.fields) {
        const v = form[f.name];
        body[f.name] = f.type === "int" ? Number(v ?? 0) : f.type === "date" ? (v ? String(v).slice(0, 10) : null) : f.type === "bool" ? !!v : (v ?? "");
      }
      return editing === "new" ? api.post(`/api/admin/content/${def.key}`, body) : api.patch(`/api/admin/content/${def.key}/${(editing as Row).id}`, body);
    },
    onSuccess: () => { toast({ title: "Saved" }); setEditing(null); refresh(); },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/api/admin/content/${def.key}/${id}`), onSuccess: refresh });
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Button size="sm" onClick={() => open("new")}><Plus className="w-4 h-4 mr-1" />Add</Button></div>
      {list.isLoading ? <Skeleton className="h-24 w-full" /> : (list.data ?? []).length === 0 ? <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Nothing here yet.</CardContent></Card> : (list.data ?? []).map((r) => (
        <Card key={r.id}><CardContent className="p-3 flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate font-medium">{r[def.titleField]} {def.key === "testimonials" && !r.verified && <span className="text-xs text-muted-foreground font-normal">(not verified, hidden)</span>}</span>
          <span className="flex items-center gap-2 shrink-0"><Badge variant={r.published ? "default" : "secondary"}>{r.published ? "Live" : "Draft"}</Badge>
            <Button size="sm" variant="outline" onClick={() => open(r)}><Pencil className="w-4 h-4" /></Button>
            <Button size="sm" variant="outline" onClick={() => { if (confirm("Delete this item?")) remove.mutate(r.id); }}><Trash2 className="w-4 h-4" /></Button></span>
        </CardContent></Card>
      ))}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing === "new" ? "Add" : "Edit"} {def.label.toLowerCase().replace(/s$/, "")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {def.fields.map((f) => f.type === "bool" ? (
              <label key={f.name} className="flex items-center gap-2 text-sm"><Switch checked={!!form[f.name]} onCheckedChange={(v) => setForm({ ...form, [f.name]: v })} />{f.label}</label>
            ) : (
              <div key={f.name} className="space-y-1"><Label>{f.label}</Label>
                {f.type === "long" ? <Textarea rows={5} value={form[f.name] ?? ""} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />
                  : <Input type={f.type === "int" ? "number" : f.type === "date" ? "date" : "text"} value={f.type === "date" ? String(form[f.name] ?? "").slice(0, 10) : form[f.name] ?? ""} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} />}
              </div>
            ))}
            <div className="flex justify-end"><Button disabled={save.isPending} onClick={() => save.mutate()}>Save</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const SETTINGS: FieldDef[] = [
  { name: "contact_email", label: "Contact email" }, { name: "contact_phone", label: "Contact phone" }, { name: "contact_whatsapp", label: "WhatsApp number" },
  { name: "contact_address", label: "Address", type: "long" }, { name: "academy_about", label: "About the Academy", type: "long" },
  { name: "corporate_info", label: "Corporate training information", type: "long" }, { name: "refund_policy", label: "Refund policy", type: "long" },
  { name: "privacy_url", label: "Privacy policy link" }, { name: "terms_url", label: "Terms link" },
];

function SettingsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-content", "settings"], queryFn: () => api.get<Record<string, string>>("/api/admin/content/settings") });
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const values = form ?? q.data;
  const save = useMutation({
    mutationFn: () => api.put("/api/admin/content/settings", values),
    onSuccess: () => { toast({ title: "Saved" }); qc.invalidateQueries({ queryKey: ["content", "settings"] }); },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  if (!values) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="max-w-2xl space-y-3">
      {SETTINGS.map((f) => (
        <div key={f.name} className="space-y-1"><Label>{f.label}</Label>
          {f.type === "long" ? <Textarea rows={4} value={values[f.name] ?? ""} onChange={(e) => setForm({ ...values, [f.name]: e.target.value })} />
            : <Input value={values[f.name] ?? ""} onChange={(e) => setForm({ ...values, [f.name]: e.target.value })} />}
        </div>
      ))}
      <Button disabled={save.isPending} onClick={() => save.mutate()}>Save details</Button>
    </div>
  );
}

export default function AdminContent() {
  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-1">Site content</h1>
      <p className="text-sm text-muted-foreground mb-5">Changes to published items appear on the website within a minute. Course details, prices and the calendar are managed under Courses and Cohorts.</p>
      <Tabs defaultValue="banners">
        <TabsList className="flex-wrap h-auto">{COLLECTIONS.map((c) => <TabsTrigger key={c.key} value={c.key}>{c.label}</TabsTrigger>)}<TabsTrigger value="settings">Contact and policies</TabsTrigger></TabsList>
        {COLLECTIONS.map((c) => <TabsContent key={c.key} value={c.key} className="pt-4"><CollectionTab def={c} /></TabsContent>)}
        <TabsContent value="settings" className="pt-4"><SettingsTab /></TabsContent>
      </Tabs>
    </AdminLayout>
  );
}
