import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { formatMoney, STATUS_LABEL } from "@/lib/money";

type Status = keyof typeof STATUS_LABEL;
interface Row {
  id: string; tx_ref: string; amount: string; currency: string; payment_status: Status; method: string; amount_paid: string;
  amount_refunded: string; balance: string; discount_amount: string; discount_code: string | null; created_at: string; paid_at?: string | null;
  full_name: string; email: string; course_title: string; cohort_name: string | null;
}
interface Detail extends Row { transactions: { id: string; kind: string; amount: string; method: string; reference: string; note: string; created_at: string; recorded_by: string | null }[]; documents: { id: string; kind: string; number: string }[] }
interface Discount { id: string; code: string; discount_type: "percent" | "fixed"; value: string; currency: string | null; max_uses: number; used_count: number; valid_until: string | null; active: boolean; course_title: string | null }

const m = (n: string | number, c: string) => formatMoney(Number(n), c);
const dt = (v?: string | null) => (v ? new Date(v).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

function PaymentsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get("payment");
  const setOpenId = (id: string | null) => { const n = new URLSearchParams(searchParams); if (id) n.set("payment", id); else n.delete("payment"); setSearchParams(n, { replace: true }); };
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [form, setForm] = useState({ amount: "", reference: "", note: "", revoke: false });

  const list = useQuery({ queryKey: ["fin-payments", status, q, from, to], queryFn: () => api.get<Row[]>(`/api/admin/finance/payments?${status !== "all" ? `status=${status}&` : ""}${from ? `from=${from}&` : ""}${to ? `to=${to}&` : ""}q=${encodeURIComponent(q)}`) });
  const detail = useQuery({ queryKey: ["fin-payment", openId], enabled: !!openId, queryFn: () => api.get<Detail>(`/api/admin/finance/payments/${openId}`) });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["fin-payments"] }); qc.invalidateQueries({ queryKey: ["fin-payment"] }); qc.invalidateQueries({ queryKey: ["fin-balances"] }); };
  const act = useMutation({
    mutationFn: (v: { action: string; body: Record<string, unknown> }) => api.post(`/api/admin/finance/payments/${openId}/${v.action}`, v.body),
    onSuccess: () => { toast({ title: "Saved" }); setForm({ amount: "", reference: "", note: "", revoke: false }); refresh(); },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  const d = detail.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="Search name, email or reference" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All statuses</SelectItem>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">From <Input type="date" className="h-10 w-40" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">To <Input type="date" className="h-10 w-40" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {(from || to) && <Button size="sm" variant="ghost" onClick={() => { setFrom(""); setTo(""); }}>Clear dates</Button>}
      </div>
      {list.isLoading ? <Skeleton className="h-40 w-full" /> : (list.data ?? []).length === 0 ? <Card><CardContent className="p-8 text-center text-muted-foreground">No payments found.</CardContent></Card> : (
        <div className="space-y-2">
          {list.data!.map((p) => (
            <Card key={p.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setOpenId(p.id)}><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0"><p className="font-medium truncate">{p.full_name} <span className="text-xs text-muted-foreground">{p.email}</span></p><p className="text-xs text-muted-foreground">{p.course_title}{p.cohort_name ? ` · ${p.cohort_name}` : ""} · {p.method.replace("_", " ")}</p><p className="text-xs text-muted-foreground">Ordered {dt(p.created_at)}{p.paid_at ? ` · Paid ${dt(p.paid_at)}` : ""}</p></div>
              <div className="flex items-center gap-3 text-sm"><span>{m(p.amount_paid, p.currency)} / {m(p.amount, p.currency)}</span><Badge>{STATUS_LABEL[p.payment_status]}</Badge></div>
            </CardContent></Card>
          ))}
        </div>
      )}

      <Dialog open={!!openId} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Payment {d?.tx_ref}</DialogTitle></DialogHeader>
          {!d ? <Skeleton className="h-32 w-full" /> : (
            <div className="space-y-4 text-sm">
              <div><p className="font-medium">{d.full_name} · {d.course_title}</p>
                <p className="text-xs text-muted-foreground">{d.email} · Ordered {dt(d.created_at)}</p>
                <p className="text-muted-foreground">Due {m(d.amount, d.currency)} · paid {m(d.amount_paid, d.currency)} · refunded {m(d.amount_refunded, d.currency)} · <Badge>{STATUS_LABEL[d.payment_status]}</Badge></p></div>
              {d.documents.length > 0 && <div className="flex flex-wrap gap-2">{d.documents.map((x) => <Link key={x.id} to={`/document/${x.id}`} className="rounded border px-2 py-0.5 text-xs hover:bg-muted">{x.number}</Link>)}</div>}
              <ul className="divide-y rounded border">{d.transactions.length === 0 ? <li className="p-2 text-muted-foreground">No money recorded yet.</li> : d.transactions.map((t) => (
                <li key={t.id} className="p-2 flex justify-between gap-2"><span><span className="text-xs text-muted-foreground block">{dt(t.created_at)}</span>{t.kind === "refund" ? "Refund" : "Payment"} · {t.method.replace("_", " ")}{t.reference ? ` · ${t.reference}` : ""}{t.note ? ` · ${t.note}` : ""}</span><span className={t.kind === "refund" ? "text-destructive" : ""}>{t.kind === "refund" ? "-" : ""}{m(t.amount, d.currency)}</span></li>
              ))}</ul>
              <div className="space-y-2 rounded border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1"><Label>Amount ({d.currency})</Label><Input type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Reference</Label><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Bank reference" /></div>
                </div>
                <div className="space-y-1"><Label>Note or refund reason</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground"><Switch checked={form.revoke} onCheckedChange={(v) => setForm({ ...form, revoke: v })} /> End the learner's access when refunding</label>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={act.isPending || !(Number(form.amount) > 0)} onClick={() => act.mutate({ action: "confirm", body: { amount: Number(form.amount), method: "bank_transfer", reference: form.reference, note: form.note } })}>Record payment received</Button>
                  <Button size="sm" variant="outline" disabled={act.isPending || !(Number(form.amount) > 0) || !form.note.trim()} onClick={() => act.mutate({ action: "refund", body: { amount: Number(form.amount), reason: form.note, reference: form.reference, revoke_access: form.revoke } })}>Refund</Button>
                  <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => { if (confirm("Waive this payment and enrol the learner?")) act.mutate({ action: "waive", body: { note: form.note } }); }}>Waive</Button>
                  <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => { if (confirm("Mark as failed and release the held place?")) act.mutate({ action: "fail", body: { note: form.note } }); }}>Mark failed</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BalancesTab() {
  const { data, isLoading } = useQuery({ queryKey: ["fin-balances"], queryFn: () => api.get<{ rows: (Row & { balance: string })[]; totals: Record<string, number> }>("/api/admin/finance/balances") });
  if (isLoading) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="space-y-3">
      <div className="flex gap-3 flex-wrap">{Object.entries(data?.totals ?? {}).map(([c, v]) => <Card key={c}><CardContent className="p-3"><p className="text-xs text-muted-foreground">Outstanding ({c})</p><p className="text-lg font-semibold">{m(v, c)}</p></CardContent></Card>)}
        {!Object.keys(data?.totals ?? {}).length && <p className="text-sm text-muted-foreground">Nothing outstanding.</p>}</div>
      {(data?.rows ?? []).map((r) => (
        <Card key={r.id}><CardContent className="p-3 flex flex-wrap justify-between gap-2 text-sm">
          <span>{r.full_name} · {r.course_title}<span className="block text-xs text-muted-foreground">{r.email} · {r.method.replace("_", " ")} · {new Date(r.created_at).toLocaleDateString("en-GB")}</span></span>
          <span className="font-medium">{m(r.balance, r.currency)} <Badge variant="outline">{STATUS_LABEL[r.payment_status]}</Badge></span>
        </CardContent></Card>
      ))}
    </div>
  );
}

function DiscountsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const blank = { code: "", discount_type: "percent", value: "", currency: "GBP", max_uses: "0", valid_until: "" };
  const [f, setF] = useState(blank);
  const list = useQuery({ queryKey: ["fin-discounts"], queryFn: () => api.get<Discount[]>("/api/admin/finance/discounts") });
  const refresh = () => qc.invalidateQueries({ queryKey: ["fin-discounts"] });
  const create = useMutation({
    mutationFn: () => api.post("/api/admin/finance/discounts", { ...f, value: Number(f.value), max_uses: Number(f.max_uses), valid_until: f.valid_until || null }),
    onSuccess: () => { toast({ title: "Code created" }); setOpen(false); setF(blank); refresh(); },
    onError: (e: Error) => toast({ title: "Could not create", description: e.message, variant: "destructive" }),
  });
  const toggle = useMutation({ mutationFn: (v: { id: string; active: boolean }) => api.patch(`/api/admin/finance/discounts/${v.id}`, { active: v.active }), onSuccess: refresh });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/api/admin/finance/discounts/${id}`), onSuccess: refresh,
    onError: (e: Error) => toast({ title: "Could not delete", description: e.message, variant: "destructive" }),
  });
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Button size="sm" onClick={() => setOpen(true)}><Plus className="w-4 h-4 mr-1" />New code</Button></div>
      {(list.data ?? []).map((d) => (
        <Card key={d.id}><CardContent className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span><span className="font-mono font-semibold">{d.code}</span> · {d.discount_type === "percent" ? `${Number(d.value)}% off` : `${m(d.value, d.currency ?? "GBP")} off`}
            <span className="block text-xs text-muted-foreground">Used {d.used_count}{d.max_uses ? ` of ${d.max_uses}` : ""}{d.valid_until ? ` · until ${d.valid_until.slice(0, 10)}` : ""}{d.course_title ? ` · ${d.course_title}` : ""}</span></span>
          <span className="flex items-center gap-2"><Switch checked={d.active} onCheckedChange={(v) => toggle.mutate({ id: d.id, active: v })} />
            <Button size="sm" variant="outline" onClick={() => { if (confirm(`Delete ${d.code}?`)) remove.mutate(d.id); }}><Trash2 className="w-4 h-4" /></Button></span>
        </CardContent></Card>
      ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New discount code</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Code</Label><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="WELCOME20" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label>Type</Label>
                <Select value={f.discount_type} onValueChange={(v) => setF({ ...f, discount_type: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="percent">Percent</SelectItem><SelectItem value="fixed">Fixed amount</SelectItem></SelectContent></Select></div>
              <div className="space-y-1"><Label>{f.discount_type === "percent" ? "Percent off" : "Amount off"}</Label><Input type="number" min={0} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></div>
              {f.discount_type === "fixed" && <div className="space-y-1"><Label>Currency</Label>
                <Select value={f.currency} onValueChange={(v) => setF({ ...f, currency: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="GBP">GBP</SelectItem><SelectItem value="NGN">NGN</SelectItem></SelectContent></Select></div>}
              <div className="space-y-1"><Label>Maximum uses (0 = no limit)</Label><Input type="number" min={0} value={f.max_uses} onChange={(e) => setF({ ...f, max_uses: e.target.value })} /></div>
              <div className="space-y-1"><Label>Valid until</Label><Input type="date" value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></div>
            </div>
            <div className="flex justify-end"><Button disabled={create.isPending || !f.code || !f.value} onClick={() => create.mutate()}>Create</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReconciliationTab() {
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const { data, isLoading } = useQuery({
    queryKey: ["fin-recon", from, to],
    queryFn: () => api.get<{ by_method: { currency: string; method: string; received: string; refunded: string; entries: string }[]; by_status: { payment_status: Status; currency: string; payments: string; due: string; paid: string }[] }>(`/api/admin/finance/reconciliation?from=${from}&to=${to}`),
  });
  return (
    <div className="space-y-4">
      <div className="flex gap-2 items-end"><div className="space-y-1"><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div className="space-y-1"><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div></div>
      {isLoading ? <Skeleton className="h-32 w-full" /> : (
        <>
          <div><h3 className="text-sm font-semibold mb-2">Money in and out by method</h3>
            {(data?.by_method ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No transactions in this period.</p> : (
              <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th>Currency</th><th>Method</th><th className="text-right">Received</th><th className="text-right">Refunded</th><th className="text-right">Net</th></tr></thead>
                <tbody className="divide-y">{data!.by_method.map((r) => <tr key={r.currency + r.method}><td className="py-1">{r.currency}</td><td>{r.method.replace("_", " ")}</td><td className="text-right">{m(r.received, r.currency)}</td><td className="text-right">{m(r.refunded, r.currency)}</td><td className="text-right font-medium">{m(Number(r.received) - Number(r.refunded), r.currency)}</td></tr>)}</tbody></table>
            )}</div>
          <div><h3 className="text-sm font-semibold mb-2">Orders by status</h3>
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-muted-foreground"><th>Status</th><th>Currency</th><th className="text-right">Orders</th><th className="text-right">Due</th><th className="text-right">Paid</th></tr></thead>
              <tbody className="divide-y">{(data?.by_status ?? []).map((r) => <tr key={r.payment_status + r.currency}><td className="py-1">{STATUS_LABEL[r.payment_status]}</td><td>{r.currency}</td><td className="text-right">{r.payments}</td><td className="text-right">{m(r.due, r.currency)}</td><td className="text-right">{m(r.paid, r.currency)}</td></tr>)}</tbody></table></div>
        </>
      )}
    </div>
  );
}

export default function AdminFinance() {
  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-1">Finance</h1>
      <p className="text-sm text-muted-foreground mb-5">Payments, bank transfers, refunds, balances and discount codes.</p>
      <Tabs defaultValue="payments">
        <TabsList><TabsTrigger value="payments">Payments</TabsTrigger><TabsTrigger value="balances">Balances</TabsTrigger><TabsTrigger value="discounts">Discount codes</TabsTrigger><TabsTrigger value="reconciliation">Reconciliation</TabsTrigger></TabsList>
        <TabsContent value="payments" className="pt-4"><PaymentsTab /></TabsContent>
        <TabsContent value="balances" className="pt-4"><BalancesTab /></TabsContent>
        <TabsContent value="discounts" className="pt-4"><DiscountsTab /></TabsContent>
        <TabsContent value="reconciliation" className="pt-4"><ReconciliationTab /></TabsContent>
      </Tabs>
    </AdminLayout>
  );
}
