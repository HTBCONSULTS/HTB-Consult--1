import { useParams } from "react-router-dom";
import Layout from "@/components/Layout";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/hooks/use-cohorts";

interface Doc {
  kind: "invoice" | "receipt" | "credit_note"; number: string; issued_at: string; currency: string;
  learner: { name: string; email: string }; course: { title: string; reference: string | null };
  cohort: { name: string; start_date: string | null; end_date: string | null } | null;
  list_amount: number; discount_amount: number; discount_code: string | null; amount_due: number; payment_reference: string;
  transaction: { amount: number; method: string; reference: string; date: string } | null;
}
const TITLE = { invoice: "Invoice", receipt: "Receipt", credit_note: "Credit note" } as const;

const PaymentDocument = () => {
  const { id } = useParams();
  const { data, isLoading, isError } = useQuery({ queryKey: ["payment-doc", id], queryFn: () => api.get<Doc>(`/api/payments/documents/${id}`) });
  if (isLoading) return <p className="p-10 text-center text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="p-10 text-center text-muted-foreground">This document could not be found.</p>;
  const m = (n: number) => formatMoney(n, data.currency);
  return (
    <Layout>
    <div className="mx-auto w-full max-w-2xl p-4 sm:p-6 lg:p-8">
      <div className="print:hidden mb-4 flex justify-end"><Button variant="outline" size="sm" onClick={() => window.print()}><Printer size={14} className="mr-1" />Print or save as PDF</Button></div>
      <article className="rounded-md border bg-card p-8 space-y-6">
        <header className="flex items-start justify-between">
          <div><h1 className="text-xl font-bold">HTB Consults</h1><p className="text-xs text-muted-foreground">HTB Academy</p></div>
          <div className="text-right"><p className="text-lg font-semibold">{TITLE[data.kind]}</p><p className="text-sm">{data.number}</p><p className="text-xs text-muted-foreground">{formatDate(data.issued_at)}</p></div>
        </header>
        <section className="text-sm"><p className="text-xs uppercase text-muted-foreground">Billed to</p><p className="font-medium">{data.learner.name}</p><p>{data.learner.email}</p></section>
        <section className="text-sm">
          <p className="font-medium">{data.course.title}{data.course.reference ? ` (${data.course.reference})` : ""}</p>
          {data.cohort && <p className="text-muted-foreground">{data.cohort.name}, {formatDate(data.cohort.start_date)} to {formatDate(data.cohort.end_date)}</p>}
        </section>
        <table className="w-full text-sm">
          <tbody className="divide-y">
            <tr><td className="py-2">Course fee</td><td className="py-2 text-right">{m(data.list_amount)}</td></tr>
            {data.discount_amount > 0 && <tr><td className="py-2">Discount{data.discount_code ? ` (${data.discount_code})` : ""}</td><td className="py-2 text-right">-{m(data.discount_amount)}</td></tr>}
            <tr className="font-semibold"><td className="py-2">Amount due</td><td className="py-2 text-right">{m(data.amount_due)}</td></tr>
            {data.transaction && <tr><td className="py-2">{data.kind === "credit_note" ? "Refunded" : "Received"} by {data.transaction.method.replace("_", " ")}{data.transaction.reference ? ` (${data.transaction.reference})` : ""}, {formatDate(data.transaction.date)}</td><td className="py-2 text-right font-semibold">{m(data.transaction.amount)}</td></tr>}
          </tbody>
        </table>
        <footer className="text-xs text-muted-foreground">Payment reference {data.payment_reference}</footer>
      </article>
    </div>
    </Layout>
  );
};

export default PaymentDocument;
