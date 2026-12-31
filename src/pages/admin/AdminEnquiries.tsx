import { useMemo, useState } from "react";
import { Download, Inbox, Search } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AdminLayout from "@/components/AdminLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { toCsv } from "@/lib/programmeStats";
import { useToast } from "@/hooks/use-toast";

type Submission = {
  id: string; form_type: string; name: string; email: string; summary: string;
  payload: Record<string, unknown>; status: "new" | "handled"; emailed: boolean; created_at: string;
};

const TYPES: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "contact", label: "Contact" },
  { key: "corporate", label: "Corporate training" },
];
const typeLabel = (t: string) => TYPES.find((x) => x.key === t)?.label ?? t;
const fmt = (v: string) => new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const AdminEnquiries = () => {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [type, setType] = useState("all");
  const [show, setShow] = useState<"all" | "new" | "handled">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Submission | null>(null);

  const list = useQuery({ queryKey: ["admin-submissions"], queryFn: () => api.get<Submission[]>("/api/admin/submissions") });
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: string }) => api.patch(`/api/admin/submissions/${v.id}`, { status: v.status }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["admin-submissions"] });
      setOpen((o) => (o && o.id === v.id ? { ...o, status: v.status as Submission["status"] } : o));
    },
    onError: () => toast({ title: "Could not update", variant: "destructive" }),
  });

  const rows = list.data ?? [];
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) =>
      (type === "all" || r.form_type === type) && (show === "all" || r.status === show) &&
      (!term || `${r.name} ${r.email} ${r.summary}`.toLowerCase().includes(term)));
  }, [rows, type, show, q]);
  const newCount = rows.filter((r) => r.status === "new").length;

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([toCsv(shown.map((r) => ({ received: fmt(r.created_at), form: typeLabel(r.form_type), name: r.name, email: r.email, status: r.status, details: Object.entries(r.payload).map(([k, v]) => `${k}: ${String(v)}`).join(" | ") })))], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "enquiries.csv"; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2"><Inbox size={22} /> Enquiries</h1>
            <p className="text-sm text-muted-foreground">Every message from the Contact page and the Corporate training form, saved live from the site. {newCount} new.</p>
          </div>
          <Button variant="outline" className="gap-1.5" disabled={!shown.length} onClick={exportCsv}><Download size={14} /> Export</Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {TYPES.map((t) => (
            <Button key={t.key} size="sm" variant={type === t.key ? "default" : "outline"} onClick={() => setType(t.key)}>
              {t.label} <span className="ml-1.5 text-xs opacity-70">{t.key === "all" ? rows.length : rows.filter((r) => r.form_type === t.key).length}</span>
            </Button>
          ))}
          <span className="mx-1 h-5 w-px bg-border" />
          {(["all", "new", "handled"] as const).map((s) => (
            <Button key={s} size="sm" variant={show === s ? "secondary" : "ghost"} onClick={() => setShow(s)} className="capitalize">{s}</Button>
          ))}
          <div className="relative ml-auto w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search name, email, text" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {list.isLoading ? <Skeleton className="h-40 w-full" /> : list.isError ? (
          <p className="text-sm text-destructive">Could not load enquiries.</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">No enquiries to show yet. New form submissions appear here as soon as they are sent.</p>
        ) : (
          <div className="space-y-2">
            {shown.map((r) => (
              <Card key={r.id} className="cursor-pointer hover:border-primary/50" onClick={() => setOpen(r)}>
                <CardContent className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{r.name} <span className="font-normal text-muted-foreground">· {r.email}</span></p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{r.summary}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{fmt(r.created_at)} · {typeLabel(r.form_type)}</p>
                  </div>
                  <Badge variant={r.status === "new" ? "default" : "secondary"} className="shrink-0 capitalize">{r.status}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {open && (
            <>
              <DialogHeader><DialogTitle>{typeLabel(open.form_type)} · {open.name}</DialogTitle></DialogHeader>
              <p className="text-xs text-muted-foreground">Received {fmt(open.created_at)} · {open.emailed ? "Also emailed to the team" : "Saved here (email not sent)"}</p>
              <dl className="space-y-2 text-sm">
                {Object.entries(open.payload).map(([k, v]) => (
                  <div key={k}><dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="whitespace-pre-wrap break-words">{String(v) || "-"}</dd></div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild variant="outline"><a href={`mailto:${open.email}`}>Reply by email</a></Button>
                <Button disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: open.id, status: open.status === "new" ? "handled" : "new" })}>
                  {open.status === "new" ? "Mark as handled" : "Mark as new"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminEnquiries;
